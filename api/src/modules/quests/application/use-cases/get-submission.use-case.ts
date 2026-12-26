import type { ObjectStorage } from '../../../../shared/application/ports/object-storage.port';
import { ForbiddenError, NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { QuestRepository } from '../ports/quest.repository';
import type { SeasonLookup } from '../ports/season-lookup.port';
import type { SubmissionRepository } from '../ports/submission.repository';
import { loadSeasonInfo, resolveActorScope } from '../quest-access';

export const EVIDENCE_READ_TTL_SECONDS = 10 * 60;

export type GetSubmissionInput = { actorId: string; submissionId: string };
export type GetSubmissionOutput = {
  submissionId: string;
  questId: string;
  questTitle: string;
  scope: string;
  status: string;
  isLate: boolean;
  text: string | null;
  evidenceUrls: string[];
  baseXpAwarded: number;
  bonusXpAwarded: number;
  bonusJustification: string | null;
  feedback: string | null;
  submittedAt: string;
  evaluatedAt: string | null;
  authorName: string;
  clanName: string;
  /** Membro que enviou, inclusive em missao de cla (null se saiu da temporada): alvo dos cartoes. */
  authorMemberId: string | null;
};

export class GetSubmissionUseCase {
  constructor(
    private readonly submissions: SubmissionRepository,
    private readonly quests: QuestRepository,
    private readonly seasons: SeasonLookup,
    private readonly storage: ObjectStorage,
  ) {}

  async execute(input: GetSubmissionInput): Promise<GetSubmissionOutput> {
    const submission = await this.submissions.findById(UniqueEntityId.restore(input.submissionId));
    if (!submission) throw new NotFoundError('SUBMISSION_NOT_FOUND', 'Submission not found');
    const season = await loadSeasonInfo(this.seasons, submission.seasonId.value);
    const actor = await resolveActorScope(this.seasons, season, input.actorId);

    // organizador da temporada, autor, ou membro do cla (apenas coletivas)
    if (actor.role === 'PARTICIPANT') {
      const isAuthor = submission.submittedByUserId.value === input.actorId.toLowerCase();
      const isClanMate =
        submission.scope === 'CLAN_COLLECTIVE' && submission.clanId.value === actor.member.clanId;
      if (!isAuthor && !isClanMate) {
        throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You cannot see this submission');
      }
    }

    const quest = await this.quests.findById(submission.questId);
    const authorMemberId =
      submission.memberId?.value ??
      (await this.seasons.findMemberByUser(season.id, submission.submittedByUserId.value))?.id ??
      null;
    const evidenceUrls = await Promise.all(
      submission.evidenceKeys.map((key) => this.storage.presignGet(key, EVIDENCE_READ_TTL_SECONDS)),
    );
    return {
      submissionId: submission.id.value,
      questId: submission.questId.value,
      questTitle: quest?.title.value ?? '',
      scope: submission.scope,
      status: submission.status,
      isLate: submission.isLate,
      text: submission.text,
      evidenceUrls,
      baseXpAwarded: submission.baseXpAwarded,
      bonusXpAwarded: submission.bonusXpAwarded,
      bonusJustification: submission.bonusJustification,
      feedback: submission.feedback,
      submittedAt: submission.submittedAt.toISOString(),
      evaluatedAt: submission.evaluatedAt?.toISOString() ?? null,
      authorName: (await this.seasons.findUserName(submission.submittedByUserId.value)) ?? '',
      clanName: (await this.seasons.findClanName(submission.clanId.value)) ?? '',
      authorMemberId,
    };
  }
}
