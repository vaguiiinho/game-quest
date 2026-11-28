import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { ConflictError, NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SubmissionRepository } from '../../../quests/application/ports/submission.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { assertOrganizer, loadSeason } from '../../../seasons/application/season-guards';
import { Feedback } from '../../domain/feedback.vo';

export type RejectSubmissionInput = { actorId: string; submissionId: string; feedback: string };
export type RejectSubmissionOutput = { submissionId: string; status: string };

/** Rejeita uma submissao PENDING (sem movimento de XP, logo sem ledger). Permitido a suspensos. */
export class RejectSubmissionUseCase {
  constructor(
    private readonly submissions: SubmissionRepository,
    private readonly seasons: SeasonRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: RejectSubmissionInput): Promise<RejectSubmissionOutput> {
    const feedback = Feedback.create(input.feedback);
    return this.uow.run(async () => {
      const submission = await this.submissions.findByIdForUpdate(
        UniqueEntityId.restore(input.submissionId),
      );
      if (!submission) throw new NotFoundError('SUBMISSION_NOT_FOUND', 'Submission not found');
      const season = await loadSeason(this.seasons, submission.seasonId.value);
      assertOrganizer(season, input.actorId);
      season.assertActive();
      if (submission.status !== 'PENDING') {
        throw new ConflictError(
          'SUBMISSION_NOT_PENDING',
          'Only PENDING submissions can be evaluated',
        );
      }
      submission.reject(feedback.value, UniqueEntityId.restore(input.actorId), this.clock.now());
      await this.submissions.save(submission); // activeKey = null libera o reenvio (R14)
      return { submissionId: submission.id.value, status: submission.status };
    });
  }
}
