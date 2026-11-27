import { ForbiddenError, NotFoundError } from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Quest } from '../domain/quest.entity';
import type { QuestRepository } from './ports/quest.repository';
import type { MemberInfo, SeasonInfo, SeasonLookup } from './ports/season-lookup.port';

export async function loadSeasonInfo(lookup: SeasonLookup, seasonId: string): Promise<SeasonInfo> {
  const season = await lookup.findSeason(seasonId);
  if (!season) throw new NotFoundError('SEASON_NOT_FOUND', 'Season not found');
  return season;
}

export async function loadQuest(quests: QuestRepository, questId: string): Promise<Quest> {
  const quest = await quests.findById(UniqueEntityId.restore(questId));
  if (!quest) throw new NotFoundError('QUEST_NOT_FOUND', 'Quest not found');
  return quest;
}

export function assertOrganizer(season: SeasonInfo, actorId: string): void {
  if (season.organizerId !== actorId.toLowerCase()) {
    throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You do not manage this season');
  }
}

export type ActorScope =
  { role: 'ORGANIZER'; member: null } | { role: 'PARTICIPANT'; member: MemberInfo };

/** R2: organizador dono ou membro da temporada; caso contrario 403. */
export async function resolveActorScope(
  lookup: SeasonLookup,
  season: SeasonInfo,
  actorId: string,
): Promise<ActorScope> {
  if (season.organizerId === actorId.toLowerCase()) return { role: 'ORGANIZER', member: null };
  const member = await lookup.findMemberByUser(season.id, actorId);
  if (!member)
    throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You have no access to this season');
  return { role: 'PARTICIPANT', member };
}
