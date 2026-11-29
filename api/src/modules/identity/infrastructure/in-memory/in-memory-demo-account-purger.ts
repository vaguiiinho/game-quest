import type {
  DemoAccountPurger,
  DemoForeignActions,
  DemoPurgeCounts,
} from '../../application/ports/demo-account-purger.port';
import type { InMemoryUserRepository } from './in-memory-user.repository';

const NO_FOREIGN: DemoForeignActions = {
  organizedSeasons: 0,
  submissionsJudged: 0,
  cardsIssued: 0,
  ledgerEntries: 0,
  leaderAssignments: 0,
  statusChanges: 0,
};

/** Purger de teste: remove so o usuario; contagens e acoes de terceiros sao configuraveis. */
export class InMemoryDemoAccountPurger implements DemoAccountPurger {
  foreign: DemoForeignActions = { ...NO_FOREIGN };
  purged: DemoPurgeCounts = {
    memberships: 0,
    submissions: 0,
    cards: 0,
    leaderLogs: 0,
  };
  failOnPurge = false;
  purgedIds: string[] = [];

  constructor(private readonly users: InMemoryUserRepository) {}

  countForeignActions(): Promise<DemoForeignActions> {
    return Promise.resolve(this.foreign);
  }

  purgeAccount(userId: string): Promise<DemoPurgeCounts> {
    if (this.failOnPurge) return Promise.reject(new Error('purge failed'));
    this.users.items.delete(userId);
    this.purgedIds.push(userId);
    return Promise.resolve(this.purged);
  }
}
