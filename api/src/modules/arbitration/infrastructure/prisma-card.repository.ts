import { Injectable } from '@nestjs/common';
import type { Card as CardRow } from '../../../generated/prisma/client';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import type { CardRepository } from '../application/ports/card.repository';
import { CardType } from '../domain/card-type.vo';
import { Card } from '../domain/card.entity';

const uuid = (v: string): UniqueEntityId => UniqueEntityId.restore(v);

function toCardDomain(row: CardRow): Card {
  return Card.restore(uuid(row.id), {
    seasonId: uuid(row.seasonId),
    memberId: uuid(row.memberId),
    type: CardType.create(row.type),
    reason: row.reason,
    suspendedUntil: row.suspendedUntil,
    status: row.status,
    issuedById: uuid(row.issuedById),
    issuedAt: row.issuedAt,
    consumedAt: row.consumedAt,
    consumedBySubmissionId: row.consumedBySubmissionId ? uuid(row.consumedBySubmissionId) : null,
    expiredAt: row.expiredAt,
  });
}

@Injectable()
export class PrismaCardRepository implements CardRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async findById(id: UniqueEntityId): Promise<Card | null> {
    const row = await this.host.client.card.findUnique({ where: { id: id.value } });
    return row ? toCardDomain(row) : null;
  }

  async findActiveYellowByMember(memberId: UniqueEntityId): Promise<Card | null> {
    const row = await this.host.client.card.findFirst({
      where: { memberId: memberId.value, type: 'YELLOW', status: 'ACTIVE' },
      orderBy: { issuedAt: 'asc' },
    });
    return row ? toCardDomain(row) : null;
  }

  async findBySeason(seasonId: UniqueEntityId, memberId?: UniqueEntityId): Promise<Card[]> {
    const rows = await this.host.client.card.findMany({
      where: { seasonId: seasonId.value, memberId: memberId?.value },
      orderBy: [{ issuedAt: 'desc' }, { id: 'desc' }],
    });
    return rows.map(toCardDomain);
  }

  async findRedByMembers(memberIds: UniqueEntityId[]): Promise<Card[]> {
    const rows = await this.host.client.card.findMany({
      where: { type: 'RED', memberId: { in: memberIds.map((m) => m.value) } },
    });
    return rows.map(toCardDomain);
  }

  async save(card: Card): Promise<void> {
    const data = {
      status: card.status,
      consumedAt: card.consumedAt,
      consumedBySubmissionId: card.consumedBySubmissionId?.value ?? null,
      expiredAt: card.expiredAt,
    };
    await this.host.client.card.upsert({
      where: { id: card.id.value },
      create: {
        id: card.id.value,
        seasonId: card.seasonId.value,
        memberId: card.memberId.value,
        type: card.type.value,
        reason: card.reason,
        suspendedUntil: card.suspendedUntil,
        issuedById: card.issuedById.value,
        issuedAt: card.issuedAt,
        ...data,
      },
      update: data,
    });
  }
}
