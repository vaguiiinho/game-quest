import type { ObjectStorage } from '../../../../shared/application/ports/object-storage.port';
import { ConflictError, ForbiddenError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Highlight, PodiumEntry } from '../../domain/season-highlights';
import type { ClanRepository } from '../ports/clan.repository';
import type { SeasonMemberRepository } from '../ports/season-member.repository';
import type { SeasonResultRepository } from '../ports/season-result.repository';
import type { SeasonRepository } from '../ports/season.repository';
import { resolveCrestUrl } from '../crest-url';
import { loadSeason } from '../season-guards';

export type GetSeasonResultsInput = { actorId: string; seasonId: string };
export type GetSeasonResultsOutput = {
  podium: (PodiumEntry & { crestUrl: string | null })[];
  highlights: Highlight[];
};

export class GetSeasonResultsUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly results: SeasonResultRepository,
    private readonly clans: ClanRepository,
    private readonly storage: ObjectStorage,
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
    // o snapshot do podio nao muda; o brasao e resolvido pelo cla atual
    const clans = await this.clans.findBySeason(season.id);
    const podium = await Promise.all(
      result.podium.map(async (entry) => ({
        ...entry,
        crestUrl: await resolveCrestUrl(
          this.storage,
          clans.find((c) => c.id.value === entry.clanId)?.crestKey ?? null,
        ),
      })),
    );
    return { podium, highlights: result.highlights };
  }
}
