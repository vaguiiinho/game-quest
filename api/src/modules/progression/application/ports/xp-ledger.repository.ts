import type { XpLedgerEntry } from '../../domain/xp-ledger-entry.entity';

export type LedgerQuery = {
  seasonId: string;
  memberId?: string;
  clanId?: string;
  after?: { createdAt: Date; id: string };
  limit: number;
};

/** Ledger append-only (R16): nao ha update nem delete. */
export interface XpLedgerRepository {
  add(entry: XpLedgerEntry): Promise<void>;
  /** Mais recentes primeiro (`createdAt` desc, `id` desc). */
  list(query: LedgerQuery): Promise<XpLedgerEntry[]>;
}

export const XP_LEDGER_REPOSITORY = Symbol('XpLedgerRepository');
