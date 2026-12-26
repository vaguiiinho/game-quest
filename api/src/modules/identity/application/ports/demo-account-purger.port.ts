/**
 * Mistura entre o sandbox demo e dados reais (R40). Soma > 0 => `DEMO_RESET_UNSAFE`.
 */
export type DemoForeignActions = {
  /** Linhas de usuarios nao-DEMO dentro de temporadas de organizador DEMO. */
  outsidersInDemoSeasons: number;
  /** Linhas de usuarios DEMO dentro de temporadas de terceiros. */
  demoRowsInOtherSeasons: number;
  /** Status de conta nao-DEMO alterado por um usuario DEMO. */
  statusChanges: number;
};

export type DemoPurgeCounts = {
  users: number;
  seasons: number;
  memberships: number;
  submissions: number;
  cards: number;
  leaderLogs: number;
  ledgerEntries: number;
};

/**
 * Apaga o sandbox demo inteiro (ADR 0010): todos os usuarios `DEMO` e as temporadas que eles
 * organizam. Deve rodar dentro do UnitOfWork do chamador.
 */
export interface DemoAccountPurger {
  /** Trava o sandbox ate o fim da transacao e conta o que impede o purge. */
  countForeignActions(): Promise<DemoForeignActions>;
  purgeSandbox(): Promise<DemoPurgeCounts>;
}

export const DEMO_ACCOUNT_PURGER = Symbol('DemoAccountPurger');
