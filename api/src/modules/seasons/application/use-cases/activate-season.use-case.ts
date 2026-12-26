import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import type { ClanRepository } from '../ports/clan.repository';
import type { SeasonJobScheduler } from '../ports/season-job-scheduler.port';
import type { SeasonMemberRepository } from '../ports/season-member.repository';
import type { SeasonRepository } from '../ports/season.repository';
import { assertOrganizer, loadSeasonForUpdate } from '../season-guards';

export type ActivateSeasonInput = { actorId: string; seasonId: string };
export type ActivateSeasonOutput = { seasonId: string; status: string };

export class ActivateSeasonUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly clans: ClanRepository,
    private readonly members: SeasonMemberRepository,
    private readonly scheduler: SeasonJobScheduler,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: ActivateSeasonInput): Promise<ActivateSeasonOutput> {
    const season = await this.uow.run(async () => {
      const season = await loadSeasonForUpdate(this.seasons, input.seasonId);
      assertOrganizer(season, input.actorId);

      const [clans, members] = await Promise.all([
        this.clans.findBySeason(season.id),
        this.members.findBySeason(season.id),
      ]);
      const summaries = clans.map((clan) => {
        const clanMembers = members.filter((m) => m.clanId.equals(clan.id));
        return {
          clanId: clan.id.value,
          memberCount: clanMembers.length,
          hasLeader: clanMembers.some((m) => m.isWeeklyLeader),
        };
      });
      season.activate(summaries, this.clock.now());
      await this.seasons.save(season);
      return season;
    });
    await this.scheduler.scheduleWeeklyRollover(season.id.value, season.rules.timezone);
    return { seasonId: season.id.value, status: season.status };
  }
}
