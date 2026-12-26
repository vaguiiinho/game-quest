import type {
  DemoAccountPurger,
  DemoForeignActions,
  DemoPurgeCounts,
} from '../../application/ports/demo-account-purger.port';
import type { InMemoryUserRepository } from './in-memory-user.repository';

const NO_FOREIGN: DemoForeignActions = {
  outsidersInDemoSeasons: 0,
  demoRowsInOtherSeasons: 0,
  statusChanges: 0,
};

/** Purger de teste: remove so os usuarios DEMO; contagens e mistura sao configuraveis. */
export class InMemoryDemoAccountPurger implements DemoAccountPurger {
  foreign: DemoForeignActions = { ...NO_FOREIGN };
  purged: DemoPurgeCounts = {
    users: 0,
    seasons: 0,
    memberships: 0,
    submissions: 0,
    cards: 0,
    leaderLogs: 0,
    ledgerEntries: 0,
  };
  failOnPurge = false;
  purgedIds: string[] = [];

  constructor(private readonly users: InMemoryUserRepository) {}

  countForeignActions(): Promise<DemoForeignActions> {
    return Promise.resolve(this.foreign);
  }

  purgeSandbox(): Promise<DemoPurgeCounts> {
    if (this.failOnPurge) return Promise.reject(new Error('purge failed'));
    for (const [id, user] of this.users.items) {
      if (user.role !== 'DEMO') continue;
      this.users.items.delete(id);
      this.purgedIds.push(id);
    }
    return Promise.resolve(this.purged);
  }
}
