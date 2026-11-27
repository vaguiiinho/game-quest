import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Season } from '../../domain/season.entity';

export interface SeasonRepository {
  findById(id: UniqueEntityId): Promise<Season | null>;
  findManyByIds(ids: UniqueEntityId[]): Promise<Season[]>;
  listByOrganizer(organizerId: UniqueEntityId): Promise<Season[]>;
  /** Upsert. */
  save(season: Season): Promise<void>;
}

export const SEASON_REPOSITORY = Symbol('SeasonRepository');
