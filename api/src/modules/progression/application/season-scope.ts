import { ForbiddenError, NotFoundError } from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonMemberRepository } from '../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../seasons/application/ports/season.repository';
import type { SeasonMember } from '../../seasons/domain/season-member.entity';
import type { Season } from '../../seasons/domain/season.entity';

export type SeasonScope =
  | { role: 'ORGANIZER'; season: Season; member: null }
  | { role: 'PARTICIPANT'; season: Season; member: SeasonMember };

/** R2: organizador dono ou membro da temporada; senao 403. */
export async function resolveSeasonScope(
  seasons: SeasonRepository,
  members: SeasonMemberRepository,
  seasonId: string,
  actorId: string,
): Promise<SeasonScope> {
  const season = await seasons.findById(UniqueEntityId.restore(seasonId));
  if (!season) throw new NotFoundError('SEASON_NOT_FOUND', 'Season not found');
  const actor = UniqueEntityId.restore(actorId);
  if (season.isOrganizedBy(actor)) return { role: 'ORGANIZER', season, member: null };
  const member = await members.findByUserAndSeason(actor, season.id);
  if (!member) {
    throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You have no access to this season');
  }
  return { role: 'PARTICIPANT', season, member };
}
