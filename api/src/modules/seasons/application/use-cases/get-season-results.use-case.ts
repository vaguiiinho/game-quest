import { ConflictError, ForbiddenError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Highlight, PodiumEntry } from '../../domain/season-highlights';
import type { SeasonMemberRepository } from '../ports/season-member.repository';
import type { SeasonResultRepository } from '../ports/season-result.repository';
import type { SeasonRepository } from '../ports/season.repository';
import { loadSeason } from '../season-guards';

export type GetSeasonResultsInput = { actorId: string; seasonId: string };
export type GetSeasonResultsOutput = { podium: PodiumEntry[]; highlights: Highlight[] };

export class GetSeasonResultsUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly results: SeasonResultRepository,
  ) {}

  async execute(input: GetSeasonResultsInput): Promise<GetSeasonResultsOutput> {
    const season = await loadSeason(this.seasons, input.seasonId);
    const actorId = UniqueEntityId.restore(input.actorId);
    if (
      !season.isOrganizedBy(actorId) &&
      !(await this.members.findByUserAndSeason(actorId, season.id))
    ) {
      throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You have no access to this season');
    }
    const result = season.status === 'CLOSED' ? await this.results.findBySeason(season.id) : null;
    if (!result)
      throw new ConflictError(
        'SEASON_NOT_CLOSED',
        'Season results are only available after closing',
      );
    return { podium: result.podium, highlights: result.highlights };
  }
}
