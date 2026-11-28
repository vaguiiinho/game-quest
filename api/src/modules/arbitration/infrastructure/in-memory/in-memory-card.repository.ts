import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { CardRepository } from '../../application/ports/card.repository';
import type { RedCardExpiryScheduler } from '../../application/ports/red-card-expiry-scheduler.port';
import type { Card } from '../../domain/card.entity';

export class InMemoryCardRepository implements CardRepository {
  readonly items = new Map<string, Card>();

  findById(id: UniqueEntityId): Promise<Card | null> {
    return Promise.resolve(this.items.get(id.value) ?? null);
  }

  findActiveYellowByMember(memberId: UniqueEntityId): Promise<Card | null> {
    return Promise.resolve(
      [...this.items.values()]
        .filter((c) => c.memberId.equals(memberId) && c.type.isYellow && c.status === 'ACTIVE')
        .sort((a, b) => a.issuedAt.getTime() - b.issuedAt.getTime())[0] ?? null,
    );
  }

  findBySeason(seasonId: UniqueEntityId, memberId?: UniqueEntityId): Promise<Card[]> {
    return Promise.resolve(
      [...this.items.values()]
        .filter((c) => c.seasonId.equals(seasonId) && (!memberId || c.memberId.equals(memberId)))
        .sort((a, b) => b.issuedAt.getTime() - a.issuedAt.getTime()),
    );
  }

  findRedByMembers(memberIds: UniqueEntityId[]): Promise<Card[]> {
    return Promise.resolve(
      [...this.items.values()].filter(
        (c) => c.type.isRed && memberIds.some((m) => m.equals(c.memberId)),
      ),
    );
  }

  save(card: Card): Promise<void> {
    this.items.set(card.id.value, card);
    return Promise.resolve();
  }
}

/** Registra agendamentos de expiracao (testes). */
export class RecordingRedCardExpiryScheduler implements RedCardExpiryScheduler {
  readonly scheduled: { cardId: string; suspendedUntil: Date }[] = [];

  scheduleExpiry(cardId: string, suspendedUntil: Date): Promise<void> {
    this.scheduled.push({ cardId, suspendedUntil });
    return Promise.resolve();
  }
}
