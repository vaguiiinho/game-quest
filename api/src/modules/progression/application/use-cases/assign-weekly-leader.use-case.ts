import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { RealtimeNotifier } from '../../../../shared/application/ports/realtime-notifier.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { notifySafely } from '../../../../shared/application/notify-safely';
import type { WeekCalendar } from '../../../../shared/application/ports/week-calendar.port';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { ClanRepository } from '../../../seasons/application/ports/clan.repository';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { assertOrganizer, loadSeason } from '../../../seasons/application/season-guards';
import { WeekStart } from '../../../seasons/domain/week-start.vo';
import { WeeklyLeaderLog } from '../../domain/weekly-leader-log.entity';
import type { WeeklyLeaderLogRepository } from '../ports/weekly-leader-log.repository';

export type AssignWeeklyLeaderInput = {
  actorId: string;
  seasonId: string;
  clanId: string;
  memberId: string;
};
export type AssignWeeklyLeaderOutput = { clanId: string; leaderUserId: string };

/** R18: designacao manual do lider (obrigatoria na 1a semana; tambem substituicao). */
export class AssignWeeklyLeaderUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly clans: ClanRepository,
    private readonly members: SeasonMemberRepository,
    private readonly logs: WeeklyLeaderLogRepository,
    private readonly calendar: WeekCalendar,
    private readonly uow: UnitOfWork,
    private readonly notifier: RealtimeNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(input: AssignWeeklyLeaderInput): Promise<AssignWeeklyLeaderOutput> {
    const season = await loadSeason(this.seasons, input.seasonId);
    assertOrganizer(season, input.actorId);
    season.assertNotClosed();
    const now = this.clock.now();
    const weekStart = WeekStart.create(this.calendar.weekStartOf(now, season.rules.timezone));

    const leaderUserId = await this.uow.run(async () => {
      const clan = await this.clans.findByIdForUpdate(UniqueEntityId.restore(input.clanId));
      if (!clan || !clan.seasonId.equals(season.id)) {
        throw new NotFoundError('CLAN_NOT_FOUND', 'Clan not found in this season');
      }
      const target = await this.members.findByIdForUpdate(UniqueEntityId.restore(input.memberId));
      if (!target || !target.clanId.equals(clan.id)) {
        throw new ValidationError('The member does not belong to this clan', 'TARGET_NOT_IN_CLAN');
      }
      if (target.isSuspended(now)) {
        throw new ForbiddenError('MEMBER_SUSPENDED', 'The member is suspended by a red card');
      }
      const clanMembers = (await this.members.findBySeason(season.id)).filter((m) =>
        m.clanId.equals(clan.id),
      );
      for (const m of clanMembers) {
        if (m.isWeeklyLeader && !m.id.equals(target.id)) {
          m.setLeader(false);
          await this.members.save(m);
        }
      }
      target.setLeader(true);
      await this.members.save(target);
      await this.logs.add(
        WeeklyLeaderLog.createManual({
          seasonId: season.id,
          clanId: clan.id,
          leader: { memberId: target.id, userId: target.userId },
          weekStart,
          weeklyXpAtElection: target.weeklyXp,
          assignedById: UniqueEntityId.restore(input.actorId),
          now,
        }),
      );
      return target.userId.value;
    });

    await notifySafely(() =>
      this.notifier.leaderChanged({
        seasonId: season.id.value,
        clanId: input.clanId,
        userId: leaderUserId,
        weekStart: weekStart.toISOString(),
      }),
    );
    return { clanId: input.clanId, leaderUserId };
  }
}
