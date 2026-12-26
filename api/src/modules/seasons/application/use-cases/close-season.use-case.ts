import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { computeHighlights, computePodium } from '../../domain/season-highlights';
import type { ClanRepository } from '../ports/clan.repository';
import type { SeasonHighlightsSource } from '../ports/season-highlights-source.port';
import type { SeasonJobScheduler } from '../ports/season-job-scheduler.port';
import type { SeasonResultRepository } from '../ports/season-result.repository';
import type { SeasonRepository } from '../ports/season.repository';
import { assertOrganizer, loadSeasonForUpdate } from '../season-guards';

export type CloseSeasonInput = { actorId: string; seasonId: string };
export type CloseSeasonOutput = { seasonId: string; status: string };

export class CloseSeasonUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly clans: ClanRepository,
    private readonly results: SeasonResultRepository,
    private readonly highlights: SeasonHighlightsSource,
    private readonly scheduler: SeasonJobScheduler,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: CloseSeasonInput): Promise<CloseSeasonOutput> {
    const now = this.clock.now();

    const season = await this.uow.run(async () => {
      const season = await loadSeasonForUpdate(this.seasons, input.seasonId);
      assertOrganizer(season, input.actorId);
      season.close(now); // lanca INVALID_SEASON_STATUS fora de ACTIVE
      const clans = await this.clans.findBySeason(season.id);
      const stats = await this.highlights.loadMemberStats(season.id.value);
      await this.seasons.save(season);
      await this.results.save({
        seasonId: season.id.value,
        podium: computePodium(
          clans.map((c) => ({
            clanId: c.id.value,
            name: c.name.value,
            colorHex: c.colorHex.value,
            totalXp: c.totalXp,
          })),
        ),
        highlights: computeHighlights(stats),
        createdAt: now,
      });
      return season;
    });
    await this.scheduler.cancelWeeklyRollover(season.id.value);
    return { seasonId: season.id.value, status: season.status };
  }
}
