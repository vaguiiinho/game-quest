import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Season } from '../../domain/season.entity';

export interface SeasonRepository {
  findById(id: UniqueEntityId): Promise<Season | null>;
  /** Como `findById`, mas bloqueia a linha (`SELECT ... FOR UPDATE`) ate o fim da transacao. */
  findByIdForUpdate(id: UniqueEntityId): Promise<Season | null>;
  /**
   * Como `findById`, com `SELECT ... FOR SHARE`: varias escritas da temporada seguem em paralelo,
   * mas o encerramento espera todas terminarem (e elas esperam por ele).
   */
  findByIdForShare(id: UniqueEntityId): Promise<Season | null>;
  findManyByIds(ids: UniqueEntityId[]): Promise<Season[]>;
  listByOrganizer(organizerId: UniqueEntityId): Promise<Season[]>;
  /** Upsert. */
  save(season: Season): Promise<void>;
}

export const SEASON_REPOSITORY = Symbol('SeasonRepository');
