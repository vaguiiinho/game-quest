import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { ConflictError, ForbiddenError } from '../../../../shared/domain/errors/domain-error';
import { canOrganize, isDemo } from '../../../../shared/domain/roles';
import { parseIsoDate } from '../../../../shared/domain/parse-iso-date';
import { DateRange } from '../../../../shared/domain/value-objects/date-range.vo';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { SeasonName } from '../../domain/season-name.vo';
import { SeasonRules, type SeasonRulesInput } from '../../domain/season-rules.vo';
import { Season } from '../../domain/season.entity';
import type { SeasonRepository } from '../ports/season.repository';
import type { UserDirectory } from '../ports/user-directory.port';

export const DEMO_SEASON_LIMIT = 5;

export type CreateSeasonInput = SeasonRulesInput & {
  actorId: string;
  name: string;
  startsAt: string;
  endsAt: string;
};
export type CreateSeasonOutput = { seasonId: string; status: string };

export class CreateSeasonUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly users: UserDirectory,
    private readonly clock: Clock,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: CreateSeasonInput): Promise<CreateSeasonOutput> {
    const actor = await this.users.findById(input.actorId);
    if (!actor || !canOrganize(actor.role)) {
      throw new ForbiddenError('FORBIDDEN_ROLE', 'Only organizers can create seasons');
    }
    const season = Season.create({
      organizerId: UniqueEntityId.restore(input.actorId),
      name: SeasonName.create(input.name),
      period: DateRange.create(
        parseIsoDate(input.startsAt, 'startsAt'),
        parseIsoDate(input.endsAt, 'endsAt'),
      ),
      rules: SeasonRules.create(input),
      now: this.clock.now(),
    });
    if (isDemo(actor.role)) await this.saveWithinDemoLimit(season);
    else await this.seasons.save(season);
    return { seasonId: season.id.value, status: season.status };
  }

  /** R37: o lock na conta serializa criacoes simultaneas, para o limite nao ser burlado. */
  private saveWithinDemoLimit(season: Season): Promise<void> {
    return this.uow.run(async () => {
      await this.users.lockById(season.organizerId.value);
      const existing = await this.seasons.listByOrganizer(season.organizerId);
      if (existing.length >= DEMO_SEASON_LIMIT) {
        throw new ConflictError(
          'DEMO_SEASON_LIMIT',
          `The demo account can have at most ${DEMO_SEASON_LIMIT} seasons`,
        );
      }
      await this.seasons.save(season);
    });
  }
}
