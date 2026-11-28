import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { QuestScopeName } from '../../domain/quest-scope.vo';
import type { Submission } from '../../domain/submission.entity';

export interface SubmissionRepository {
  findById(id: UniqueEntityId): Promise<Submission | null>;
  /** Como `findById`, mas bloqueia a linha (`SELECT ... FOR UPDATE`) ate o fim da transacao (R14). */
  findByIdForUpdate(id: UniqueEntityId): Promise<Submission | null>;
  /** Todas as submissoes (qualquer status) da missao feitas por membros do cla. */
  findByQuestAndClan(questId: UniqueEntityId, clanId: UniqueEntityId): Promise<Submission[]>;
  /** Fila FIFO (`submittedAt`, `id`) de submissoes PENDING da temporada, com cursor "keyset". */
  listPending(
    seasonId: UniqueEntityId,
    options: {
      scope?: QuestScopeName;
      after?: { submittedAt: Date; id: string };
      limit: number;
    },
  ): Promise<Submission[]>;
  /** Submissao ativa (PENDING/APPROVED/VOIDED_BY_CARD) do membro na missao individual. */
  findActiveByMember(questId: UniqueEntityId, memberId: UniqueEntityId): Promise<Submission | null>;
  /** Submissao ativa do cla na missao coletiva. */
  findActiveByClan(questId: UniqueEntityId, clanId: UniqueEntityId): Promise<Submission | null>;
  /**
   * Submissoes "minhas" para listagem: individuais do `memberId` + coletivas do `clanId`
   * entre as `questIds`, mais recentes primeiro.
   */
  findMine(
    questIds: UniqueEntityId[],
    memberId: UniqueEntityId,
    clanId: UniqueEntityId,
  ): Promise<Submission[]>;
  /** Upsert. Viola `activeKey` unico => ConflictError `ALREADY_SUBMITTED`. */
  save(submission: Submission): Promise<void>;
}

export const SUBMISSION_REPOSITORY = Symbol('SubmissionRepository');
