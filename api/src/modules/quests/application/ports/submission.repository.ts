import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Submission } from '../../domain/submission.entity';

export interface SubmissionRepository {
  findById(id: UniqueEntityId): Promise<Submission | null>;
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
