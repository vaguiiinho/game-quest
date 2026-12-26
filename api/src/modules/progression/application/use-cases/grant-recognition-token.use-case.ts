import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { RealtimeNotifier } from '../../../../shared/application/ports/realtime-notifier.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/errors/domain-error';
import { Reason } from '../../../../shared/domain/value-objects/reason.vo';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { loadSeasonForShare } from '../../../seasons/application/season-guards';
import { notifyAwards } from '../award-notifications';
import type { WeeklyLeaderLogRepository } from '../ports/weekly-leader-log.repository';
import type { XpAwarder, AwardRequest } from '../xp-awarder';

export type GrantRecognitionTokenInput = {
  actorId: string;
  seasonId: string;
  targetMemberId: string;
  reason: string;
};
export type GrantRecognitionTokenOutput = { entryId: string; amount: number };

/** R19: o lider vigente reconhece um colega do cla (1 token por log de lideranca). */
export class GrantRecognitionTokenUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly logs: WeeklyLeaderLogRepository,
    private readonly awarder: XpAwarder,
    private readonly uow: UnitOfWork,
    private readonly notifier: RealtimeNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(input: GrantRecognitionTokenInput): Promise<GrantRecognitionTokenOutput> {
    const reason = Reason.create(input.reason);
    const actorUserId = UniqueEntityId.restore(input.actorId);
    const now = this.clock.now();

    const { request, result } = await this.uow.run(async () => {
      const season = await loadSeasonForShare(this.seasons, input.seasonId);
      season.assertActive();
      const found = await this.members.findByUserAndSeason(actorUserId, season.id);
      if (!found) throw new ForbiddenError('NOT_A_MEMBER', 'You are not a member of this season');
      // o lock da linha do lider serializa tokens concorrentes
      const leader = await this.members.findByIdForUpdate(found.id);
      if (!leader) throw new NotFoundError('MEMBER_NOT_FOUND', 'Member not found');
      if (leader.isSuspended(now)) {
        throw new ForbiddenError('MEMBER_SUSPENDED', 'You are suspended by a red card');
      }
      if (!leader.isWeeklyLeader) {
        throw new ForbiddenError('NOT_WEEKLY_LEADER', 'Only the weekly leader can grant tokens');
      }
      const log = await this.logs.findLatestByClan(season.id, leader.clanId);
      if (!log || !log.memberId?.equals(leader.id)) {
        throw new ForbiddenError('NOT_WEEKLY_LEADER', 'Only the weekly leader can grant tokens');
      }
      if (log.tokenUsedAt !== null) {
        throw new ConflictError('TOKEN_ALREADY_USED', 'The recognition token was already used');
      }
      const target = await this.members.findById(UniqueEntityId.restore(input.targetMemberId));
      if (!target || !target.seasonId.equals(season.id)) {
        throw new NotFoundError('MEMBER_NOT_FOUND', 'Target member not found');
      }
      if (target.id.equals(leader.id)) {
        throw new ValidationError('You cannot recognize yourself', 'CANNOT_TARGET_SELF');
      }
      if (!target.clanId.equals(leader.clanId)) {
        throw new ValidationError('The member does not belong to your clan', 'TARGET_NOT_IN_CLAN');
      }
      if (target.isSuspended(now)) {
        throw new ForbiddenError('MEMBER_SUSPENDED', 'The member is suspended by a red card');
      }

      const awardRequest: AwardRequest = {
        seasonId: season.id.value,
        type: 'RECOGNITION_TOKEN',
        amount: season.rules.recognitionTokenXp.value,
        buckets: ['SEASON', 'HISTORICAL'], // nao influencia eleicao (weekly) nem podio (clan)
        memberId: target.id.value,
        userId: target.userId.value,
        clanId: target.clanId.value,
        actorId: input.actorId,
        reason: reason.value,
        referenceType: 'WEEKLY_LEADER_LOG',
        referenceId: log.id.value,
        now,
      };
      const awarded = await this.awarder.award(awardRequest);
      log.useToken(UniqueEntityId.restore(awarded.entryId), now);
      await this.logs.save(log);
      return { request: awardRequest, result: awarded };
    });

    await notifyAwards(this.notifier, request.seasonId, [{ request, result }]);
    return { entryId: result.entryId, amount: request.amount };
  }
}
