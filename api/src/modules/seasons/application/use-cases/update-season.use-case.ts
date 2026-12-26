import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { parseIsoDate } from '../../../../shared/domain/parse-iso-date';
import { DateRange } from '../../../../shared/domain/value-objects/date-range.vo';
import { SeasonName } from '../../domain/season-name.vo';
import type { SeasonRulesInput } from '../../domain/season-rules.vo';
import type { SeasonJobScheduler } from '../ports/season-job-scheduler.port';
import type { SeasonRepository } from '../ports/season.repository';
import { assertOrganizer, loadSeasonForUpdate } from '../season-guards';

export type UpdateSeasonInput = SeasonRulesInput & {
  actorId: string;
  seasonId: string;
  name?: string;
  startsAt?: string;
  endsAt?: string;
};
export type UpdateSeasonOutput = { seasonId: string };

export class UpdateSeasonUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly scheduler: SeasonJobScheduler,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: UpdateSeasonInput): Promise<UpdateSeasonOutput> {
    const { season, timezoneBefore } = await this.uow.run(async () => {
      const season = await loadSeasonForUpdate(this.seasons, input.seasonId);
      assertOrganizer(season, input.actorId);
      season.assertNotClosed();

      const timezoneBefore = season.rules.timezone;
      if (input.name !== undefined) season.rename(SeasonName.create(input.name));
      if (input.startsAt !== undefined || input.endsAt !== undefined) {
        season.reschedule(
          DateRange.create(
            input.startsAt !== undefined
              ? parseIsoDate(input.startsAt, 'startsAt')
              : season.period.start,
            input.endsAt !== undefined ? parseIsoDate(input.endsAt, 'endsAt') : season.period.end,
          ),
        );
      }
      const {
        latePenaltyPercent,
        maxBonusPercent,
        maxBonusXp,
        clanFullBonusXp,
        recognitionTokenXp,
        timezone,
      } = input;
      season.updateRules(
        season.rules.with({
          latePenaltyPercent,
          maxBonusPercent,
          maxBonusXp,
          clanFullBonusXp,
          recognitionTokenXp,
          timezone,
        }),
      );
      await this.seasons.save(season);
      return { season, timezoneBefore };
    });
    // ADR 0002: mudar o fuso de temporada ACTIVE exige re-registrar o job semanal.
    if (season.status === 'ACTIVE' && season.rules.timezone !== timezoneBefore) {
      await this.scheduler.scheduleWeeklyRollover(season.id.value, season.rules.timezone);
    }
    return { seasonId: season.id.value };
  }
}
