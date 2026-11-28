import { notifySafely } from '../../../../shared/application/notify-safely';
import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { RealtimeNotifier } from '../../../../shared/application/ports/realtime-notifier.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import type { WeekCalendar } from '../../../../shared/application/ports/week-calendar.port';
import { NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { ClanRepository } from '../../../seasons/application/ports/clan.repository';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { UserDirectory } from '../../../seasons/application/ports/user-directory.port';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { WeekStart } from '../../../seasons/domain/week-start.vo';
import { electWeeklyLeader } from '../../domain/weekly-leader-election';
import { WeeklyLeaderLog } from '../../domain/weekly-leader-log.entity';
import type { WeeklyLeaderLogRepository } from '../ports/weekly-leader-log.repository';
import type { XpCounterRepository } from '../ports/xp-counter.repository';

export type RolloverWeekInput = { seasonId: string; now?: string };
export type RolloverWeekOutput = {
  weekStart: string;
  leaders: { clanId: string; userId: string | null; changed: boolean }[];
};

/**
 * R17: virada semanal por temporada ACTIVE. Idempotente via `rolloverKey` do log AUTO
 * (reexecucao na mesma semana e no-op); tudo em 1 transacao por temporada.
 */
export class RolloverWeekUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly clans: ClanRepository,
    private readonly members: SeasonMemberRepository,
    private readonly users: UserDirectory,
    private readonly logs: WeeklyLeaderLogRepository,
    private readonly counters: XpCounterRepository,
    private readonly calendar: WeekCalendar,
    private readonly uow: UnitOfWork,
    private readonly notifier: RealtimeNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(input: RolloverWeekInput): Promise<RolloverWeekOutput> {
    const seasonId = UniqueEntityId.restore(input.seasonId);
    const season = await this.seasons.findById(seasonId);
    if (!season) throw new NotFoundError('SEASON_NOT_FOUND', 'Season not found');
    const now = input.now ? new Date(input.now) : this.clock.now();
    const weekStart = WeekStart.create(this.calendar.weekStartOf(now, season.rules.timezone));
    if (season.status !== 'ACTIVE') return { weekStart: weekStart.toISOString(), leaders: [] };

    const leaders = await this.uow.run(async () => {
      const clans = await this.clans.findBySeason(seasonId);
      const all = await this.members.findBySeason(seasonId);
      // R17': so contas ACTIVE sao elegiveis
      const activeUserIds = new Set(
        (await this.users.findManyByIds(all.map((m) => m.userId.value)))
          .filter((u) => u.status === 'ACTIVE')
          .map((u) => u.id),
      );
      const out: RolloverWeekOutput['leaders'] = [];

      for (const clan of clans) {
        const mine = all.filter((m) => m.clanId.equals(clan.id));
        const current = mine.find((m) => m.isWeeklyLeader) ?? null;
        const elected = electWeeklyLeader(
          mine
            .filter((m) => !m.isSuspended(now) && activeUserIds.has(m.userId.value))
            .map((m) => ({
              memberId: m.id.value,
              weeklyXp: m.weeklyXp,
              seasonXp: m.seasonXp,
              joinedAt: m.joinedAt,
            })),
          current?.id.value ?? null,
        );
        const winner = mine.find((m) => m.id.value === elected.memberId) ?? null;

        const inserted = await this.logs.addAutoIfAbsent(
          WeeklyLeaderLog.createAuto({
            seasonId,
            clanId: clan.id,
            leader: { memberId: winner?.id ?? null, userId: winner?.userId ?? null },
            weekStart,
            weeklyXpAtElection: elected.weeklyXp,
            now,
          }),
        );
        if (!inserted) continue; // ja virou nesta semana: no-op para este cla

        const changed = (current?.id.value ?? null) !== elected.memberId;
        if (changed) {
          if (current) {
            await this.members.setWeeklyLeader(current.id, false);
          }
          if (winner) {
            await this.members.setWeeklyLeader(winner.id, true);
          }
        }
        await this.counters.resetWeeklyForClan(clan.id.value);
        out.push({ clanId: clan.id.value, userId: winner?.userId.value ?? null, changed });
      }
      return out;
    });

    for (const leader of leaders.filter((l) => l.changed)) {
      await notifySafely(() =>
        this.notifier.leaderChanged({
          seasonId: input.seasonId,
          clanId: leader.clanId,
          userId: leader.userId,
          weekStart: weekStart.toISOString(),
        }),
      );
    }
    return { weekStart: weekStart.toISOString(), leaders };
  }
}
