import { Injectable } from '@nestjs/common';
import type {
  WeeklyLeaderLog as LogRow,
  XpLedgerEntry as LedgerRow,
} from '../../../generated/prisma/client';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import { WeekStart } from '../../seasons/domain/week-start.vo';
import type { ClanQuestBonusRepository } from '../application/ports/clan-quest-bonus.repository';
import type { WeeklyLeaderLogRepository } from '../application/ports/weekly-leader-log.repository';
import type { LedgerQuery, XpLedgerRepository } from '../application/ports/xp-ledger.repository';
import { WeeklyLeaderLog } from '../domain/weekly-leader-log.entity';
import { XpBuckets } from '../domain/xp-buckets.vo';
import { XpLedgerEntry } from '../domain/xp-ledger-entry.entity';

const uuid = (v: string): UniqueEntityId => UniqueEntityId.restore(v);
const optionalUuid = (v: string | null): UniqueEntityId | null => (v ? uuid(v) : null);

function toLedgerDomain(row: LedgerRow): XpLedgerEntry {
  return XpLedgerEntry.restore(uuid(row.id), {
    seasonId: uuid(row.seasonId),
    type: row.type,
    amount: row.amount,
    buckets: XpBuckets.create(row.buckets),
    applied: {
      season: row.appliedSeason,
      weekly: row.appliedWeekly,
      clan: row.appliedClan,
      historical: row.appliedHistorical,
    },
    userId: optionalUuid(row.userId),
    memberId: optionalUuid(row.memberId),
    clanId: optionalUuid(row.clanId),
    actorId: uuid(row.actorId),
    reason: row.reason,
    referenceType: row.referenceType,
    referenceId: uuid(row.referenceId),
    createdAt: row.createdAt,
  });
}

function toLogDomain(row: LogRow): WeeklyLeaderLog {
  return WeeklyLeaderLog.restore(uuid(row.id), {
    seasonId: uuid(row.seasonId),
    clanId: uuid(row.clanId),
    memberId: optionalUuid(row.memberId),
    userId: optionalUuid(row.userId),
    weekStart: WeekStart.create(row.weekStart),
    weeklyXpAtElection: row.weeklyXpAtElection,
    source: row.source,
    rolloverKey: row.rolloverKey,
    assignedById: optionalUuid(row.assignedById),
    tokenUsedAt: row.tokenUsedAt,
    tokenLedgerEntryId: optionalUuid(row.tokenLedgerEntryId),
    createdAt: row.createdAt,
  });
}

function logData(log: WeeklyLeaderLog) {
  return {
    id: log.id.value,
    seasonId: log.seasonId.value,
    clanId: log.clanId.value,
    memberId: log.memberId?.value ?? null,
    userId: log.userId?.value ?? null,
    weekStart: log.weekStart.value,
    weeklyXpAtElection: log.weeklyXpAtElection,
    source: log.source,
    rolloverKey: log.rolloverKey,
    assignedById: log.assignedById?.value ?? null,
    tokenUsedAt: log.tokenUsedAt,
    tokenLedgerEntryId: log.tokenLedgerEntryId?.value ?? null,
    createdAt: log.createdAt,
  };
}

@Injectable()
export class PrismaXpLedgerRepository implements XpLedgerRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async add(entry: XpLedgerEntry): Promise<void> {
    const applied = entry.applied;
    await this.host.client.xpLedgerEntry.create({
      data: {
        id: entry.id.value,
        seasonId: entry.seasonId.value,
        type: entry.type,
        amount: entry.amount,
        buckets: entry.buckets.toArray(),
        appliedSeason: applied.season,
        appliedWeekly: applied.weekly,
        appliedClan: applied.clan,
        appliedHistorical: applied.historical,
        userId: entry.userId?.value ?? null,
        memberId: entry.memberId?.value ?? null,
        clanId: entry.clanId?.value ?? null,
        actorId: entry.actorId.value,
        reason: entry.reason,
        referenceType: entry.referenceType,
        referenceId: entry.referenceId.value,
        createdAt: entry.createdAt,
      },
    });
  }

  async list(query: LedgerQuery): Promise<XpLedgerEntry[]> {
    const after = query.after;
    const rows = await this.host.client.xpLedgerEntry.findMany({
      where: {
        seasonId: query.seasonId,
        memberId: query.memberId,
        clanId: query.clanId,
        ...(after
          ? {
              OR: [
                { createdAt: { lt: after.createdAt } },
                { createdAt: after.createdAt, id: { lt: after.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit,
    });
    return rows.map(toLedgerDomain);
  }
}

@Injectable()
export class PrismaWeeklyLeaderLogRepository implements WeeklyLeaderLogRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async addAutoIfAbsent(log: WeeklyLeaderLog): Promise<boolean> {
    // ON CONFLICT DO NOTHING: um P2002 abortaria a transacao do Postgres
    const result = await this.host.client.weeklyLeaderLog.createMany({
      data: [logData(log)],
      skipDuplicates: true,
    });
    return result.count > 0;
  }

  async add(log: WeeklyLeaderLog): Promise<void> {
    await this.host.client.weeklyLeaderLog.create({ data: logData(log) });
  }

  async findLatestByClan(
    seasonId: UniqueEntityId,
    clanId: UniqueEntityId,
  ): Promise<WeeklyLeaderLog | null> {
    const row = await this.host.client.weeklyLeaderLog.findFirst({
      where: { seasonId: seasonId.value, clanId: clanId.value },
      orderBy: [{ createdAt: 'desc' }, { weekStart: 'desc' }],
    });
    return row ? toLogDomain(row) : null;
  }

  async save(log: WeeklyLeaderLog): Promise<void> {
    await this.host.client.weeklyLeaderLog.update({
      where: { id: log.id.value },
      data: {
        tokenUsedAt: log.tokenUsedAt,
        tokenLedgerEntryId: log.tokenLedgerEntryId?.value ?? null,
      },
    });
  }
}

@Injectable()
export class PrismaClanQuestBonusRepository implements ClanQuestBonusRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async exists(questId: string, clanId: string): Promise<boolean> {
    return (await this.host.client.clanQuestBonus.count({ where: { questId, clanId } })) > 0;
  }

  async add(input: { questId: string; clanId: string; ledgerEntryId: string }): Promise<void> {
    await this.host.client.clanQuestBonus.create({
      data: { id: UniqueEntityId.create().value, ...input },
    });
  }
}
