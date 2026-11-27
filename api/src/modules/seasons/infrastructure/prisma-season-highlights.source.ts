import { Injectable } from '@nestjs/common';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import type { SeasonHighlightsSource } from '../application/ports/season-highlights-source.port';
import type { MemberHighlightStat } from '../domain/season-highlights';

const DAY_MS = 24 * 3600 * 1000;

/** Agrega as estatisticas do R21 via ORM (poucos membros por temporada). */
@Injectable()
export class PrismaSeasonHighlightsSource implements SeasonHighlightsSource {
  constructor(private readonly host: PrismaTransactionHost) {}

  async loadMemberStats(seasonId: string): Promise<MemberHighlightStat[]> {
    const db = this.host.client;
    const [members, approved, cards] = await Promise.all([
      db.seasonMember.findMany({ where: { seasonId }, include: { user: true } }),
      db.submission.findMany({
        where: {
          seasonId,
          scope: 'INDIVIDUAL_GLOBAL',
          status: 'APPROVED',
          memberId: { not: null },
        },
        select: {
          memberId: true,
          isLate: true,
          submittedAt: true,
          quest: { select: { deadline: true } },
        },
      }),
      db.card.findMany({ where: { seasonId }, select: { memberId: true } }),
    ]);
    const carded = new Set(cards.map((c) => c.memberId));

    return members.map((m) => {
      const mine = approved.filter((s) => s.memberId === m.id);
      return {
        memberId: m.id,
        userId: m.userId,
        name: m.user.name,
        rank: m.user.rank,
        avatarConfigJson: JSON.stringify(m.user.avatarConfig),
        seasonXp: m.seasonXp,
        approvals: mine.length,
        earlyApprovals: mine.filter(
          (s) => !s.isLate && s.quest.deadline.getTime() - s.submittedAt.getTime() >= DAY_MS,
        ).length,
        receivedCard: carded.has(m.id),
      };
    });
  }
}
