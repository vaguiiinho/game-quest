import { Injectable } from '@nestjs/common';
import { NotFoundError } from '../../../shared/domain/errors/domain-error';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import type {
  MemberCounterResult,
  XpCounterRepository,
} from '../application/ports/xp-counter.repository';

type MemberRow = { old_season: number; old_weekly: number; season_xp: number; weekly_xp: number };
type ClanRow = { old_total: number; total_xp: number };
type UserRow = { old_xp: number; historical_xp: number };

/**
 * Contadores via `UPDATE ... GREATEST(x + delta, 0)` (R7). O valor anterior e lido sob
 * `FOR UPDATE` na mesma instrucao (CTE), de modo que o efeito aplicado (`novo - anterior`) e
 * exato e o ledger fecha com o contador (CA7, ADR 0004).
 */
@Injectable()
export class PrismaXpCounterRepository implements XpCounterRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async applyToMember(
    memberId: string,
    delta: { season: number; weekly: number },
  ): Promise<MemberCounterResult> {
    const rows = await this.host.client.$queryRaw<MemberRow[]>`
      WITH old AS (
        SELECT season_xp, weekly_xp FROM season_members WHERE id = ${memberId}::uuid FOR UPDATE
      )
      UPDATE season_members m
         SET season_xp = GREATEST(old.season_xp + ${delta.season}::int, 0),
             weekly_xp = GREATEST(old.weekly_xp + ${delta.weekly}::int, 0)
        FROM old
       WHERE m.id = ${memberId}::uuid
      RETURNING old.season_xp AS old_season, old.weekly_xp AS old_weekly, m.season_xp, m.weekly_xp`;
    const row = rows[0];
    if (!row) throw new NotFoundError('MEMBER_NOT_FOUND', 'Member not found');
    return {
      appliedSeason: row.season_xp - row.old_season,
      appliedWeekly: row.weekly_xp - row.old_weekly,
      seasonXp: row.season_xp,
      weeklyXp: row.weekly_xp,
    };
  }

  async applyToClan(clanId: string, delta: number): Promise<{ applied: number; totalXp: number }> {
    const rows = await this.host.client.$queryRaw<ClanRow[]>`
      WITH old AS (SELECT total_xp FROM clans WHERE id = ${clanId}::uuid FOR UPDATE)
      UPDATE clans c
         SET total_xp = GREATEST(old.total_xp + ${delta}::int, 0)
        FROM old
       WHERE c.id = ${clanId}::uuid
      RETURNING old.total_xp AS old_total, c.total_xp`;
    const row = rows[0];
    if (!row) throw new NotFoundError('CLAN_NOT_FOUND', 'Clan not found');
    return { applied: row.total_xp - row.old_total, totalXp: row.total_xp };
  }

  async addHistoricalXp(
    userId: string,
    amount: number,
  ): Promise<{ previousXp: number; historicalXp: number }> {
    const rows = await this.host.client.$queryRaw<UserRow[]>`
      WITH old AS (SELECT historical_xp FROM users WHERE id = ${userId}::uuid FOR UPDATE)
      UPDATE users u
         SET historical_xp = old.historical_xp + GREATEST(${amount}::int, 0)
        FROM old
       WHERE u.id = ${userId}::uuid
      RETURNING old.historical_xp AS old_xp, u.historical_xp`;
    const row = rows[0];
    if (!row) throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    return { previousXp: row.old_xp, historicalXp: row.historical_xp };
  }

  async setUserRank(userId: string, rank: string): Promise<void> {
    await this.host.client.user.update({
      where: { id: userId },
      data: { rank: rank as 'NOVICE' | 'EXPLORER' | 'STRATEGIST' | 'CHAMPION' | 'LEGEND' },
    });
  }

  async resetWeeklyForClan(clanId: string): Promise<void> {
    await this.host.client.seasonMember.updateMany({ where: { clanId }, data: { weeklyXp: 0 } });
  }
}
