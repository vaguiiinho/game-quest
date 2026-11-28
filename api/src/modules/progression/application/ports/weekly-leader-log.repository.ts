import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { WeeklyLeaderLog } from '../../domain/weekly-leader-log.entity';

export interface WeeklyLeaderLogRepository {
  /**
   * Insere o log AUTO; devolve `false` (sem lancar) se a `rolloverKey` ja existe
   * (`ON CONFLICT DO NOTHING`, para nao abortar a transacao) => virada idempotente (R17).
   */
  addAutoIfAbsent(log: WeeklyLeaderLog): Promise<boolean>;
  add(log: WeeklyLeaderLog): Promise<void>;
  /** Log vigente do cla = o mais recente. */
  findLatestByClan(
    seasonId: UniqueEntityId,
    clanId: UniqueEntityId,
  ): Promise<WeeklyLeaderLog | null>;
  /** Persiste o uso do token (`tokenUsedAt`, `tokenLedgerEntryId`). */
  save(log: WeeklyLeaderLog): Promise<void>;
}

export const WEEKLY_LEADER_LOG_REPOSITORY = Symbol('WeeklyLeaderLogRepository');
