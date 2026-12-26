import { ForbiddenError, NotFoundError } from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Season } from '../domain/season.entity';
import type { SeasonRepository } from './ports/season.repository';

export async function loadSeason(seasons: SeasonRepository, seasonId: string): Promise<Season> {
  const season = await seasons.findById(UniqueEntityId.restore(seasonId));
  if (!season) throw new NotFoundError('SEASON_NOT_FOUND', 'Season not found');
  return season;
}

/**
 * Carrega a temporada com a linha travada: `save` regrava o status, entao toda transicao/edicao
 * precisa ler e gravar na mesma transacao (senao uma edicao concorrente reabre uma encerrada).
 */
export async function loadSeasonForUpdate(
  seasons: SeasonRepository,
  seasonId: string,
): Promise<Season> {
  const season = await seasons.findByIdForUpdate(UniqueEntityId.restore(seasonId));
  if (!season) throw new NotFoundError('SEASON_NOT_FOUND', 'Season not found');
  return season;
}

/**
 * Para escritas de XP, cartoes e avaliacoes: segura o encerramento ate o commit, para o podio nao
 * ser calculado sem elas. Ordem de locks (anti-deadlock): temporada -> submissao -> membro -> cla -> usuario.
 */
export async function loadSeasonForShare(
  seasons: SeasonRepository,
  seasonId: string,
): Promise<Season> {
  const season = await seasons.findByIdForShare(UniqueEntityId.restore(seasonId));
  if (!season) throw new NotFoundError('SEASON_NOT_FOUND', 'Season not found');
  return season;
}

/** R2: so o organizador dono gerencia a temporada. */
export function assertOrganizer(season: Season, actorId: string): void {
  if (!season.isOrganizedBy(UniqueEntityId.restore(actorId))) {
    throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You do not manage this season');
  }
}
