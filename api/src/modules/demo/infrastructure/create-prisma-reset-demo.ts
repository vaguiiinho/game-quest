import { PrismaCardRepository } from '../../arbitration/infrastructure/prisma-card.repository';
import type { DemoAccountPurger } from '../../identity/application/ports/demo-account-purger.port';
import { ResetDemoAccountUseCase } from '../../identity/application/use-cases/reset-demo-account.use-case';
import { BcryptPasswordHasher } from '../../identity/infrastructure/bcrypt-password-hasher';
import { PrismaDemoAccountPurger } from '../../identity/infrastructure/prisma-demo-account-purger';
import { PrismaUserRepository } from '../../identity/infrastructure/prisma-user.repository';
import {
  PrismaClanQuestBonusRepository,
  PrismaWeeklyLeaderLogRepository,
  PrismaXpLedgerRepository,
} from '../../progression/infrastructure/prisma-progression.repositories';
import { PrismaXpCounterRepository } from '../../progression/infrastructure/prisma-xp-counter.repository';
import {
  PrismaQuestRepository,
  PrismaSubmissionRepository,
} from '../../quests/infrastructure/prisma-quest.repositories';
import {
  PrismaClanRepository,
  PrismaSeasonMemberRepository,
  PrismaSeasonRepository,
} from '../../seasons/infrastructure/prisma-season.repositories';
import type { PrismaService } from '../../../shared/infrastructure/prisma/prisma.service';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import { PrismaUnitOfWork } from '../../../shared/infrastructure/prisma/prisma-unit-of-work';
import { DateFnsWeekCalendar } from '../../../shared/infrastructure/time/date-fns-week-calendar';
import { SystemClock } from '../../../shared/infrastructure/time/system-clock';
import { composeDemoSandboxSeeder } from './compose-demo-sandbox-seeder';

/** O reset apaga e semeia tudo em uma transacao; so ele ganha mais que o timeout padrao. */
export const DEMO_RESET_TRANSACTION_OPTIONS = { maxWait: 5_000, timeout: 60_000 };

/** Reset do demo sobre Prisma. `wrapPurger` existe para os testes injetarem falhas. */
export function createPrismaResetDemo(
  prisma: PrismaService,
  wrapPurger: (purger: DemoAccountPurger) => DemoAccountPurger = (purger) => purger,
): ResetDemoAccountUseCase {
  const host = new PrismaTransactionHost(prisma);
  const uow = new PrismaUnitOfWork(prisma, host, DEMO_RESET_TRANSACTION_OPTIONS);
  const users = new PrismaUserRepository(host);
  const clock = new SystemClock();
  const seeder = composeDemoSandboxSeeder({
    users,
    seasons: new PrismaSeasonRepository(host),
    clans: new PrismaClanRepository(host),
    members: new PrismaSeasonMemberRepository(host),
    quests: new PrismaQuestRepository(host),
    submissions: new PrismaSubmissionRepository(host),
    cards: new PrismaCardRepository(host),
    ledger: new PrismaXpLedgerRepository(host),
    counters: new PrismaXpCounterRepository(host),
    leaderLogs: new PrismaWeeklyLeaderLogRepository(host),
    bonuses: new PrismaClanQuestBonusRepository(host),
    calendar: new DateFnsWeekCalendar(),
    uow,
    clock,
  });
  return new ResetDemoAccountUseCase(
    users,
    wrapPurger(new PrismaDemoAccountPurger(host)),
    seeder,
    new BcryptPasswordHasher(),
    uow,
    clock,
  );
}
