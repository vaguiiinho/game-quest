import { Injectable } from '@nestjs/common';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import type {
  DemoAccountPurger,
  DemoForeignActions,
  DemoPurgeCounts,
} from '../application/ports/demo-account-purger.port';

/**
 * Purge da conta demo (ADR 0009). Defesa em profundidade: toda delecao filtra por usuario cujo
 * `role = DEMO`, mesmo que o chamador passe outro id. Roda dentro do UnitOfWork do chamador.
 */
@Injectable()
export class PrismaDemoAccountPurger implements DemoAccountPurger {
  constructor(private readonly host: PrismaTransactionHost) {}

  async countForeignActions(userId: string): Promise<DemoForeignActions> {
    const db = this.host.client;
    const memberIds = await this.memberIds(userId);
    const [
      organizedSeasons,
      submissionsJudged,
      cardsIssued,
      ledgerEntries,
      leaders,
      statusChanges,
    ] = await Promise.all([
      db.season.count({ where: { organizerId: userId } }),
      db.submission.count({
        where: { evaluatedById: userId, submittedByUserId: { not: userId } },
      }),
      db.card.count({ where: { issuedById: userId, memberId: { notIn: memberIds } } }),
      db.xpLedgerEntry.count({
        where: { OR: [{ userId }, { actorId: userId }, { memberId: { in: memberIds } }] },
      }),
      db.weeklyLeaderLog.count({
        where: {
          assignedById: userId,
          AND: [
            { OR: [{ userId: null }, { userId: { not: userId } }] },
            { OR: [{ memberId: null }, { memberId: { notIn: memberIds } }] },
          ],
        },
      }),
      db.user.count({ where: { statusChangedById: userId, id: { not: userId } } }),
    ]);
    return {
      organizedSeasons,
      submissionsJudged,
      cardsIssued,
      ledgerEntries,
      leaderAssignments: leaders,
      statusChanges,
    };
  }

  async purgeAccount(userId: string): Promise<DemoPurgeCounts> {
    const db = this.host.client;
    const target = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (target?.role !== 'DEMO') return emptyCounts();

    const memberIds = await this.memberIds(userId);
    const submissionScope = {
      OR: [{ submittedByUserId: userId }, { memberId: { in: memberIds } }],
    };
    const submissionIds = (
      await db.submission.findMany({ where: submissionScope, select: { id: true } })
    ).map((s) => s.id);

    // 1. cartoes: solta a submissao consumida e apaga os do demo
    await db.card.updateMany({
      where: { consumedBySubmissionId: { in: submissionIds } },
      data: { consumedBySubmissionId: null },
    });
    const cards = await db.card.deleteMany({ where: { memberId: { in: memberIds } } });
    // 2. logs de lider (o ledger nunca e apagado: countForeignActions ja bloqueou o reset)
    const leaderLogs = await db.weeklyLeaderLog.deleteMany({
      where: { OR: [{ userId }, { memberId: { in: memberIds } }] },
    });
    // 3. submissoes, 4. memberships, 5. usuario (statusChangedBy de terceiros vira NULL pela FK)
    const submissions = await db.submission.deleteMany({ where: { id: { in: submissionIds } } });
    const memberships = await db.seasonMember.deleteMany({ where: { id: { in: memberIds } } });
    await db.user.deleteMany({ where: { id: userId, role: 'DEMO' } });

    return {
      memberships: memberships.count,
      submissions: submissions.count,
      cards: cards.count,
      leaderLogs: leaderLogs.count,
    };
  }

  private async memberIds(userId: string): Promise<string[]> {
    const rows = await this.host.client.seasonMember.findMany({
      where: { userId },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }
}

function emptyCounts(): DemoPurgeCounts {
  return {
    memberships: 0,
    submissions: 0,
    cards: 0,
    leaderLogs: 0,
  };
}
