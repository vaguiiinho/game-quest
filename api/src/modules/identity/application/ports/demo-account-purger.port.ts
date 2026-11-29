/**
 * Linhas que tornam o reset inseguro (D8): a conta demo como ATOR sobre dados de terceiros e
 * QUALQUER lancamento de ledger (como usuario, ator ou membro). O ledger e append-only (R16) e
 * nunca e apagado. Soma > 0 => `DEMO_RESET_UNSAFE`.
 */
export type DemoForeignActions = {
  organizedSeasons: number;
  submissionsJudged: number;
  cardsIssued: number;
  /** Lancamentos do ledger (e bonus de cla derivados) com o demo como user, actor ou membro. */
  ledgerEntries: number;
  leaderAssignments: number;
  statusChanges: number;
};

export type DemoPurgeCounts = {
  memberships: number;
  submissions: number;
  cards: number;
  leaderLogs: number;
};

/**
 * Remove a conta `DEMO` e as linhas em que ela e SUJEITO (ADR 0009), exceto o ledger, que e
 * imutavel (a existencia de ledger bloqueia o reset antes). Deve rodar dentro do UnitOfWork do chamador.
 */
export interface DemoAccountPurger {
  countForeignActions(userId: string): Promise<DemoForeignActions>;
  /** Apaga as linhas relacionadas e o proprio usuario; devolve as contagens apagadas. */
  purgeAccount(userId: string): Promise<DemoPurgeCounts>;
}

export const DEMO_ACCOUNT_PURGER = Symbol('DemoAccountPurger');
