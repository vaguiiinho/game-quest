import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type {
  Quest as QuestRow,
  Submission as SubmissionRow,
} from '../../../generated/prisma/client';
import { ConflictError } from '../../../shared/domain/errors/domain-error';
import { Percentage } from '../../../shared/domain/value-objects/percentage.vo';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { XpAmount } from '../../../shared/domain/value-objects/xp-amount.vo';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import type { QuestRepository } from '../application/ports/quest.repository';
import type { SubmissionRepository } from '../application/ports/submission.repository';
import { Deadline } from '../domain/deadline.vo';
import { QuestDescription } from '../domain/quest-description.vo';
import { QuestScope, type QuestScopeName } from '../domain/quest-scope.vo';
import { QuestTitle } from '../domain/quest-title.vo';
import { Quest, type QuestStatus } from '../domain/quest.entity';
import { Submission } from '../domain/submission.entity';

const uuid = (value: string): UniqueEntityId => UniqueEntityId.restore(value);
const optionalUuid = (value: string | null): UniqueEntityId | null => (value ? uuid(value) : null);

export function toQuestDomain(row: QuestRow): Quest {
  return Quest.restore(uuid(row.id), {
    seasonId: uuid(row.seasonId),
    scope: QuestScope.create(row.scope),
    title: QuestTitle.create(row.title),
    description: QuestDescription.create(row.description),
    baseXp: XpAmount.create(row.baseXp),
    deadline: Deadline.restore(row.deadline),
    allowLate: row.allowLate,
    requiresEvidence: row.requiresEvidence,
    maxBonusPercent: row.maxBonusPercent === null ? null : Percentage.create(row.maxBonusPercent),
    maxBonusXp: row.maxBonusXp === null ? null : XpAmount.create(row.maxBonusXp),
    status: row.status,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
  });
}

export function toSubmissionDomain(row: SubmissionRow): Submission {
  return Submission.restore(uuid(row.id), {
    questId: uuid(row.questId),
    seasonId: uuid(row.seasonId),
    scope: row.scope,
    memberId: optionalUuid(row.memberId),
    clanId: uuid(row.clanId),
    submittedByUserId: uuid(row.submittedByUserId),
    text: row.text,
    evidenceKeys: row.evidenceKeys,
    isLate: row.isLate,
    status: row.status,
    baseXpAwarded: row.baseXpAwarded,
    bonusXpAwarded: row.bonusXpAwarded,
    bonusJustification: row.bonusJustification,
    feedback: row.feedback,
    evaluatedById: optionalUuid(row.evaluatedById),
    evaluatedAt: row.evaluatedAt,
    submittedAt: row.submittedAt,
  });
}

@Injectable()
export class PrismaQuestRepository implements QuestRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async findById(id: UniqueEntityId): Promise<Quest | null> {
    const row = await this.host.client.quest.findUnique({ where: { id: id.value } });
    return row ? toQuestDomain(row) : null;
  }

  async findBySeason(
    seasonId: UniqueEntityId,
    filter?: { status?: QuestStatus; scope?: QuestScopeName },
  ): Promise<Quest[]> {
    const rows = await this.host.client.quest.findMany({
      where: { seasonId: seasonId.value, status: filter?.status, scope: filter?.scope },
      orderBy: { deadline: 'asc' },
    });
    return rows.map(toQuestDomain);
  }

  async save(quest: Quest): Promise<void> {
    const data = {
      scope: quest.scope.value,
      title: quest.title.value,
      description: quest.description.value,
      baseXp: quest.baseXp.value,
      deadline: quest.deadline.value,
      allowLate: quest.allowLate,
      requiresEvidence: quest.requiresEvidence,
      maxBonusPercent: quest.maxBonusPercent?.value ?? null,
      maxBonusXp: quest.maxBonusXp?.value ?? null,
      status: quest.status,
      publishedAt: quest.publishedAt,
    };
    await this.host.client.quest.upsert({
      where: { id: quest.id.value },
      create: {
        id: quest.id.value,
        seasonId: quest.seasonId.value,
        createdAt: quest.createdAt,
        ...data,
      },
      update: data,
    });
  }
}

@Injectable()
export class PrismaSubmissionRepository implements SubmissionRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async findById(id: UniqueEntityId): Promise<Submission | null> {
    const row = await this.host.client.submission.findUnique({ where: { id: id.value } });
    return row ? toSubmissionDomain(row) : null;
  }

  async findByIdForUpdate(id: UniqueEntityId): Promise<Submission | null> {
    await this.host.client
      .$queryRaw`SELECT id FROM submissions WHERE id = ${id.value}::uuid FOR UPDATE`;
    return this.findById(id);
  }

  async findByQuestAndClan(questId: UniqueEntityId, clanId: UniqueEntityId): Promise<Submission[]> {
    const rows = await this.host.client.submission.findMany({
      where: { questId: questId.value, clanId: clanId.value, scope: 'INDIVIDUAL_GLOBAL' },
    });
    return rows.map(toSubmissionDomain);
  }

  async listPending(
    seasonId: UniqueEntityId,
    options: {
      scope?: QuestScopeName;
      after?: { submittedAt: Date; id: string };
      limit: number;
    },
  ): Promise<Submission[]> {
    const after = options.after;
    const rows = await this.host.client.submission.findMany({
      where: {
        seasonId: seasonId.value,
        status: 'PENDING',
        scope: options.scope,
        ...(after
          ? {
              OR: [
                { submittedAt: { gt: after.submittedAt } },
                { submittedAt: after.submittedAt, id: { gt: after.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ submittedAt: 'asc' }, { id: 'asc' }],
      take: options.limit,
    });
    return rows.map(toSubmissionDomain);
  }

  async findActiveByMember(
    questId: UniqueEntityId,
    memberId: UniqueEntityId,
  ): Promise<Submission | null> {
    const row = await this.host.client.submission.findFirst({
      where: { questId: questId.value, memberId: memberId.value, status: { not: 'REJECTED' } },
    });
    return row ? toSubmissionDomain(row) : null;
  }

  async findActiveByClan(
    questId: UniqueEntityId,
    clanId: UniqueEntityId,
  ): Promise<Submission | null> {
    const row = await this.host.client.submission.findFirst({
      where: {
        questId: questId.value,
        clanId: clanId.value,
        scope: 'CLAN_COLLECTIVE',
        status: { not: 'REJECTED' },
      },
    });
    return row ? toSubmissionDomain(row) : null;
  }

  async findMine(
    questIds: UniqueEntityId[],
    memberId: UniqueEntityId,
    clanId: UniqueEntityId,
  ): Promise<Submission[]> {
    const rows = await this.host.client.submission.findMany({
      where: {
        questId: { in: questIds.map((q) => q.value) },
        OR: [
          { scope: 'INDIVIDUAL_GLOBAL', memberId: memberId.value },
          { scope: 'CLAN_COLLECTIVE', clanId: clanId.value },
        ],
      },
      orderBy: { submittedAt: 'desc' },
    });
    return rows.map(toSubmissionDomain);
  }

  async save(submission: Submission): Promise<void> {
    const data = {
      text: submission.text,
      evidenceKeys: submission.evidenceKeys,
      isLate: submission.isLate,
      status: submission.status,
      baseXpAwarded: submission.baseXpAwarded,
      bonusXpAwarded: submission.bonusXpAwarded,
      bonusJustification: submission.bonusJustification,
      feedback: submission.feedback,
      evaluatedById: submission.evaluatedById?.value ?? null,
      evaluatedAt: submission.evaluatedAt,
      activeKey: submission.activeKey,
    };
    try {
      await this.host.client.submission.upsert({
        where: { id: submission.id.value },
        create: {
          id: submission.id.value,
          questId: submission.questId.value,
          seasonId: submission.seasonId.value,
          scope: submission.scope,
          memberId: submission.memberId?.value ?? null,
          clanId: submission.clanId.value,
          submittedByUserId: submission.submittedByUserId.value,
          submittedAt: submission.submittedAt,
          ...data,
        },
        update: data,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError(
          'ALREADY_SUBMITTED',
          'There is already an active submission for this quest',
        );
      }
      throw error;
    }
  }
}
