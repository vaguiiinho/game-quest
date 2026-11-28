import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Card } from '../../domain/card.entity';

export interface CardRepository {
  findById(id: UniqueEntityId): Promise<Card | null>;
  /** Cartao amarelo ACTIVE mais antigo do membro (consumido pela proxima aprovacao). */
  findActiveYellowByMember(memberId: UniqueEntityId): Promise<Card | null>;
  /** Mais recentes primeiro. */
  findBySeason(seasonId: UniqueEntityId, memberId?: UniqueEntityId): Promise<Card[]>;
  /** Todos os cartoes RED (qualquer status) dos membros: base da elegibilidade R12. */
  findRedByMembers(memberIds: UniqueEntityId[]): Promise<Card[]>;
  /** Upsert. */
  save(card: Card): Promise<void>;
}

export const CARD_REPOSITORY = Symbol('CardRepository');
