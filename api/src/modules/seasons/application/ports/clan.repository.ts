import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Clan } from '../../domain/clan.entity';

export interface ClanRepository {
  findById(id: UniqueEntityId): Promise<Clan | null>;
  /** Como `findById`, mas bloqueia a linha (`SELECT ... FOR UPDATE`) ate o fim da transacao. */
  findByIdForUpdate(id: UniqueEntityId): Promise<Clan | null>;
  findBySeason(seasonId: UniqueEntityId): Promise<Clan[]>;
  /**
   * Upsert de nome/cor/brasao. NAO sobrescreve `totalXp` de um cla existente
   * (contadores so mudam por UPDATE atomico na parte B).
   */
  save(clan: Clan): Promise<void>;
}

export const CLAN_REPOSITORY = Symbol('ClanRepository');
