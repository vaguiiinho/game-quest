import type { UnitOfWork } from '../../../shared/application/ports/unit-of-work.port';
import { ValidationError } from '../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { PlayerRank } from '../../identity/domain/player-rank.vo';
import { XpBuckets, type XpBucketName } from '../domain/xp-buckets.vo';
import {
  type AppliedXp,
  type LedgerReferenceType,
  XpLedgerEntry,
  type XpEntryType,
} from '../domain/xp-ledger-entry.entity';
import type { XpCounterRepository } from './ports/xp-counter.repository';
import type { XpLedgerRepository } from './ports/xp-ledger.repository';

export type AwardRequest = {
  /** Opcional: permite que `referenceId` aponte para a propria entrada (ajuste manual). */
  entryId?: string;
  seasonId: string;
  type: XpEntryType;
  /** Valor nominal solicitado (pode ser negativo no ajuste manual e 0 em CARD_VOID). */
  amount: number;
  buckets: readonly XpBucketName[];
  clanId: string;
  memberId?: string | null;
  userId?: string | null;
  actorId: string;
  reason: string;
  referenceType: LedgerReferenceType;
  /** Default: o id da propria entrada. */
  referenceId?: string;
  now: Date;
};

export type RankPromotion = { userId: string; from: string; to: string; historicalXp: number };

export type AwardResult = {
  entryId: string;
  applied: AppliedXp;
  balances: { memberSeasonXp: number | null; clanTotalXp: number | null };
  promotion: RankPromotion | null;
};

/**
 * UNICO ponto de escrita de ledger + contadores (R16, ADR 0004). Seguro dentro ou fora de uma
 * transacao: usa `UnitOfWork.run` aninhado, que reaproveita a transacao externa.
 */
export class XpAwarder {
  constructor(
    private readonly counters: XpCounterRepository,
    private readonly ledger: XpLedgerRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async award(request: AwardRequest): Promise<AwardResult> {
    const buckets = XpBuckets.create(request.buckets);
    const needsMember = buckets.has('SEASON') || buckets.has('WEEKLY');
    if (needsMember && !request.memberId) {
      throw new ValidationError('memberId is required for SEASON/WEEKLY buckets', 'INVALID_AWARD');
    }
    if (buckets.has('HISTORICAL') && !request.userId) {
      throw new ValidationError('userId is required for the HISTORICAL bucket', 'INVALID_AWARD');
    }
    if (!Number.isInteger(request.amount)) {
      throw new ValidationError('XP amount must be an integer', 'INVALID_XP_AMOUNT');
    }

    return await this.uow.run(async () => {
      const { amount } = request;
      const applied: AppliedXp = { season: 0, weekly: 0, clan: 0, historical: 0 };
      const balances: AwardResult['balances'] = { memberSeasonXp: null, clanTotalXp: null };
      let promotion: RankPromotion | null = null;

      if (amount !== 0) {
        // ordem de locks: membro -> cla -> usuario
        if (needsMember) {
          const member = await this.counters.applyToMember(request.memberId as string, {
            season: buckets.has('SEASON') ? amount : 0,
            weekly: buckets.has('WEEKLY') ? amount : 0,
          });
          applied.season = member.appliedSeason;
          applied.weekly = member.appliedWeekly;
          balances.memberSeasonXp = member.seasonXp;
        }
        if (buckets.has('CLAN')) {
          const clan = await this.counters.applyToClan(request.clanId, amount);
          applied.clan = clan.applied;
          balances.clanTotalXp = clan.totalXp;
        }
        if (buckets.has('HISTORICAL') && amount > 0) {
          const userId = request.userId as string;
          const user = await this.counters.addHistoricalXp(userId, amount);
          applied.historical = user.historicalXp - user.previousXp;
          const from = PlayerRank.fromHistoricalXp(user.previousXp);
          const to = PlayerRank.fromHistoricalXp(user.historicalXp);
          if (to.isHigherThan(from)) {
            await this.counters.setUserRank(userId, to.value);
            promotion = { userId, from: from.value, to: to.value, historicalXp: user.historicalXp };
          }
        }
      }

      const entry = XpLedgerEntry.create({
        id: request.entryId ? UniqueEntityId.restore(request.entryId) : undefined,
        seasonId: UniqueEntityId.restore(request.seasonId),
        type: request.type,
        amount,
        buckets,
        applied,
        userId: request.userId ? UniqueEntityId.restore(request.userId) : null,
        memberId: request.memberId ? UniqueEntityId.restore(request.memberId) : null,
        clanId: UniqueEntityId.restore(request.clanId),
        actorId: UniqueEntityId.restore(request.actorId),
        reason: request.reason,
        referenceType: request.referenceType,
        referenceId: request.referenceId ? UniqueEntityId.restore(request.referenceId) : undefined,
        createdAt: request.now,
      });
      await this.ledger.add(entry);
      return { entryId: entry.id.value, applied, balances, promotion };
    });
  }
}
