import { Injectable } from '@nestjs/common';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import type {
  DemoAccountPurger,
  DemoForeignActions,
  DemoPurgeCounts,
} from '../application/ports/demo-account-purger.port';

const DEMO = { role: 'DEMO' } as const;
const NOT_DEMO = { role: { not: 'DEMO' } } as const;
const DEMO_SEASON = { organizer: DEMO };
const OTHER_SEASON = { organizer: NOT_DEMO };

const sum = (values: number[]): number => values.reduce((total, n) => total + n, 0);

/**
 * Purge do sandbox demo (ADR 0010). Defesa em profundidade: toda delecao filtra por temporada de
 * organizador DEMO e/ou usuario DEMO. As FKs nao bastam como protecao: algumas sao
 * `ON DELETE SET NULL` (avaliador, lider, autor de mudanca de status) e alterariam a linha real em
 * silencio. Por isso `countForeignActions` precisa cobrir todas elas antes do purge.
 */
@Injectable()
export class PrismaDemoAccountPurger implements DemoAccountPurger {
  constructor(private readonly host: PrismaTransactionHost) {}

  async countForeignActions(): Promise<DemoForeignActions> {
    await this.lockSandbox();
    const db = this.host.client;
    const outsiders = [
      await db.seasonMember.count({ where: { season: DEMO_SEASON, user: NOT_DEMO } }),
      await db.submission.count({
        where: {
          season: DEMO_SEASON,
          OR: [{ submittedBy: NOT_DEMO }, { evaluatedBy: { is: NOT_DEMO } }],
        },
      }),
      await db.card.count({ where: { season: DEMO_SEASON, issuedBy: NOT_DEMO } }),
      await db.xpLedgerEntry.count({
        where: { season: DEMO_SEASON, OR: [{ actor: NOT_DEMO }, { user: { is: NOT_DEMO } }] },
      }),
      await db.weeklyLeaderLog.count({
        where: {
          season: DEMO_SEASON,
          OR: [{ user: { is: NOT_DEMO } }, { assignedBy: { is: NOT_DEMO } }],
        },
      }),
    ];
    const intruders = [
      await db.seasonMember.count({ where: { season: OTHER_SEASON, user: DEMO } }),
      await db.submission.count({
        where: {
          season: OTHER_SEASON,
          OR: [{ submittedBy: DEMO }, { evaluatedBy: { is: DEMO } }],
        },
      }),
      await db.card.count({ where: { season: OTHER_SEASON, issuedBy: DEMO } }),
      await db.xpLedgerEntry.count({
        where: { season: OTHER_SEASON, OR: [{ actor: DEMO }, { user: { is: DEMO } }] },
      }),
      await db.weeklyLeaderLog.count({
        where: { season: OTHER_SEASON, OR: [{ user: { is: DEMO } }, { assignedBy: { is: DEMO } }] },
      }),
    ];
    return {
      outsidersInDemoSeasons: sum(outsiders),
      demoRowsInOtherSeasons: sum(intruders),
      statusChanges: await db.user.count({
        where: { ...NOT_DEMO, statusChangedBy: { is: DEMO } },
      }),
    };
  }

  /** Ordem dada pelas FKs (spec V1.5 §4). */
  async purgeSandbox(): Promise<DemoPurgeCounts> {
    const db = this.host.client;
    await db.clanQuestBonus.deleteMany({ where: { quest: { season: DEMO_SEASON } } });
    const leaderLogs = await db.weeklyLeaderLog.deleteMany({ where: { season: DEMO_SEASON } });
    // o trigger do ledger confere as mesmas condicoes (R39)
    const ledgerEntries = await db.xpLedgerEntry.deleteMany({
      where: { season: DEMO_SEASON, actor: DEMO, OR: [{ userId: null }, { user: { is: DEMO } }] },
    });
    const cards = await db.card.deleteMany({ where: { season: DEMO_SEASON } });
    const submissions = await db.submission.deleteMany({
      where: { season: DEMO_SEASON, submittedBy: DEMO },
    });
    const memberships = await db.seasonMember.deleteMany({
      where: { season: DEMO_SEASON, user: DEMO },
    });
    await db.quest.deleteMany({ where: { season: DEMO_SEASON } });
    await db.seasonResult.deleteMany({ where: { season: DEMO_SEASON } });
    await db.clan.deleteMany({ where: { season: DEMO_SEASON } });
    const seasons = await db.season.deleteMany({ where: DEMO_SEASON });
    const users = await db.user.deleteMany({ where: DEMO });

    return {
      users: users.count,
      seasons: seasons.count,
      memberships: memberships.count,
      submissions: submissions.count,
      cards: cards.count,
      leaderLogs: leaderLogs.count,
      ledgerEntries: ledgerEntries.count,
    };
  }

  /** Impede que um visitante grave no sandbox entre a checagem e o delete. */
  private async lockSandbox(): Promise<void> {
    const db = this.host.client;
    await db.$queryRaw`SELECT id FROM users WHERE role = 'DEMO' ORDER BY id FOR UPDATE`;
    await db.$queryRaw`SELECT s.id FROM seasons s JOIN users u ON u.id = s.organizer_id
      WHERE u.role = 'DEMO' ORDER BY s.id FOR UPDATE OF s`;
  }
}
