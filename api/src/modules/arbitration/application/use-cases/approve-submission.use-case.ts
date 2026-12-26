import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { RealtimeNotifier } from '../../../../shared/application/ports/realtime-notifier.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { QuestRepository } from '../../../quests/application/ports/quest.repository';
import type { SubmissionRepository } from '../../../quests/application/ports/submission.repository';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { assertOrganizer, loadSeasonForShare } from '../../../seasons/application/season-guards';
import type { SeasonMember } from '../../../seasons/domain/season-member.entity';
import {
  notifyAwards,
  type AwardRecord,
} from '../../../progression/application/award-notifications';
import type { AwardRequest, XpAwarder } from '../../../progression/application/xp-awarder';
import { bucketsFor } from '../../../progression/domain/xp-distribution';
import { XpCalculator } from '../../../progression/domain/xp-calculator';
import type { ClanEngagementService } from '../clan-engagement.service';
import type { CardRepository } from '../ports/card.repository';

export type ApproveSubmissionInput = {
  actorId: string;
  submissionId: string;
  bonusXp?: number;
  bonusJustification?: string;
  feedback?: string;
};
export type ApproveSubmissionOutput = {
  submissionId: string;
  status: string;
  baseXpAwarded: number;
  bonusXpAwarded: number;
  clanBonusAwarded: number;
  promotedTo: string | null;
};

const MAX_FEEDBACK = 1000;

/**
 * Aprova uma submissao PENDING (R6-R10, R12, R15) em UMA transacao:
 * lock da submissao/membro, calculo de XP, anulacao por cartao amarelo, ledger + contadores via
 * `XpAwarder` e bonus de engajamento. Eventos em tempo real so apos o commit.
 */
export class ApproveSubmissionUseCase {
  constructor(
    private readonly submissions: SubmissionRepository,
    private readonly quests: QuestRepository,
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly cards: CardRepository,
    private readonly awarder: XpAwarder,
    private readonly engagement: ClanEngagementService,
    private readonly uow: UnitOfWork,
    private readonly notifier: RealtimeNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(input: ApproveSubmissionInput): Promise<ApproveSubmissionOutput> {
    const feedback = input.feedback?.trim() || null;
    if (feedback !== null && feedback.length > MAX_FEEDBACK) {
      throw new ValidationError(
        `Feedback must have at most ${MAX_FEEDBACK} characters`,
        'INVALID_FEEDBACK',
      );
    }
    const outcome = await this.uow.run(() => this.approveInTransaction(input, feedback));
    await notifyAwards(this.notifier, outcome.seasonId, outcome.records);
    return outcome.output;
  }

  private async approveInTransaction(
    input: ApproveSubmissionInput,
    feedback: string | null,
  ): Promise<{ seasonId: string; records: AwardRecord[]; output: ApproveSubmissionOutput }> {
    const submissionId = UniqueEntityId.restore(input.submissionId);
    const found = await this.submissions.findById(submissionId);
    if (!found) throw new NotFoundError('SUBMISSION_NOT_FOUND', 'Submission not found');
    const season = await loadSeasonForShare(this.seasons, found.seasonId.value);
    // relida sob lock: outra avaliacao pode ter terminado enquanto a temporada estava travada
    const submission = await this.submissions.findByIdForUpdate(submissionId);
    if (!submission) throw new NotFoundError('SUBMISSION_NOT_FOUND', 'Submission not found');
    assertOrganizer(season, input.actorId);
    season.assertActive();
    if (submission.status !== 'PENDING') {
      throw new ConflictError(
        'SUBMISSION_NOT_PENDING',
        'Only PENDING submissions can be evaluated',
      );
    }
    const quest = await this.quests.findById(submission.questId);
    if (!quest) throw new NotFoundError('QUEST_NOT_FOUND', 'Quest not found');

    const now = this.clock.now();
    const evaluator = UniqueEntityId.restore(input.actorId);
    const individual = submission.scope === 'INDIVIDUAL_GLOBAL';
    let member: SeasonMember | null = null;
    if (individual) {
      member = await this.members.findByIdForUpdate(submission.memberId as UniqueEntityId);
      if (!member) throw new NotFoundError('MEMBER_NOT_FOUND', 'Author member not found');
      if (member.isSuspended(now)) {
        throw new ForbiddenError('MEMBER_SUSPENDED', 'The author is suspended by a red card');
      }
    }

    const rules = season.rules;
    const calc = XpCalculator.calculate({
      baseXp: quest.baseXp.value,
      isLate: submission.isLate,
      latePenaltyPercent: rules.latePenaltyPercent.value,
      requestedBonus: input.bonusXp ?? 0,
      bonusCap: quest.bonusCap({
        maxBonusPercent: rules.maxBonusPercent.value,
        maxBonusXp: rules.maxBonusXp?.value ?? null,
      }),
      justification: input.bonusJustification,
      yellowPending: member?.yellowCardPending ?? false,
    });

    const buckets = bucketsFor(submission.scope).toArray();
    const common = {
      seasonId: season.id.value,
      buckets,
      clanId: submission.clanId.value,
      memberId: member?.id.value ?? null,
      userId: member?.userId.value ?? null,
      actorId: input.actorId,
      referenceType: 'SUBMISSION' as const,
      referenceId: submission.id.value,
      now,
    };
    const requests: AwardRequest[] = [];

    if (calc.voided) {
      // R10: a proxima aprovacao individual consome o amarelo: 0 XP e bonus anulado
      submission.voidByCard(evaluator, now);
      const card = await this.cards.findActiveYellowByMember(member!.id);
      if (card) {
        card.consume(submission.id, now);
        await this.cards.save(card);
      }
      member!.consumeYellowCard();
      await this.members.save(member!);
      requests.push({
        ...common,
        type: 'CARD_VOID',
        amount: 0,
        reason: `Submission voided by yellow card: ${quest.title.value}`,
      });
    } else {
      submission.approve({
        base: calc.base,
        bonus: calc.bonus,
        justification: calc.justification,
        feedback,
        evaluatorId: evaluator,
        now,
      });
      if (calc.base > 0) {
        requests.push({
          ...common,
          type: 'SUBMISSION_APPROVED',
          amount: calc.base,
          reason: `Submission approved: ${quest.title.value}`,
        });
      }
      if (calc.bonus > 0) {
        requests.push({
          ...common,
          type: 'SUBMISSION_EXCELLENCE_BONUS',
          amount: calc.bonus,
          reason: calc.justification as string,
        });
      }
    }

    const records: AwardRecord[] = [];
    for (const request of requests) {
      records.push({ request, result: await this.awarder.award(request) });
    }
    await this.submissions.save(submission);

    const engagement = await this.engagement.evaluate({
      quest,
      clanId: submission.clanId,
      clanFullBonusXp: rules.clanFullBonusXp.value,
      actorId: input.actorId,
      now,
    });
    if (engagement.record) records.push(engagement.record);

    const promotions = records.flatMap((r) => (r.result.promotion ? [r.result.promotion] : []));
    return {
      seasonId: season.id.value,
      records,
      output: {
        submissionId: submission.id.value,
        status: submission.status,
        baseXpAwarded: submission.baseXpAwarded,
        bonusXpAwarded: submission.bonusXpAwarded,
        clanBonusAwarded: engagement.amount,
        promotedTo: promotions[promotions.length - 1]?.to ?? null,
      },
    };
  }
}
