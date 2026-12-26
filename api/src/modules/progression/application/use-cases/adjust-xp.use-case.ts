import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { RealtimeNotifier } from '../../../../shared/application/ports/realtime-notifier.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { NotFoundError, ValidationError } from '../../../../shared/domain/errors/domain-error';
import { Reason } from '../../../../shared/domain/value-objects/reason.vo';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { XpDelta } from '../../../../shared/domain/value-objects/xp-delta.vo';
import type { ClanRepository } from '../../../seasons/application/ports/clan.repository';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { assertOrganizer, loadSeasonForShare } from '../../../seasons/application/season-guards';
import type { XpBucketName } from '../../domain/xp-buckets.vo';
import { notifyAwards, type AwardRecord } from '../award-notifications';
import type { XpAwarder, AwardRequest } from '../xp-awarder';

export type AdjustXpInput = {
  actorId: string;
  seasonId: string;
  target: string;
  targetId: string;
  delta: number;
  reason: string;
};
export type AdjustXpOutput = { entryId: string; appliedAmount: number };

/** R20: ajuste manual do organizador, auditado no ledger com o efeito realmente aplicado (R7). */
export class AdjustXpUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly clans: ClanRepository,
    private readonly awarder: XpAwarder,
    private readonly uow: UnitOfWork,
    private readonly notifier: RealtimeNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(input: AdjustXpInput): Promise<AdjustXpOutput> {
    if (input.target !== 'MEMBER' && input.target !== 'CLAN') {
      throw new ValidationError('target must be MEMBER or CLAN', 'INVALID_ADJUSTMENT_TARGET');
    }
    const delta = XpDelta.create(input.delta);
    const reason = Reason.create(input.reason);

    const { seasonId, record, appliedAmount } = await this.uow.run(async () => {
      const season = await loadSeasonForShare(this.seasons, input.seasonId);
      assertOrganizer(season, input.actorId);
      season.assertActive();
      const entryId = UniqueEntityId.create().value;
      const base = {
        entryId,
        seasonId: season.id.value,
        type: 'MANUAL_ADJUSTMENT' as const,
        amount: delta.value,
        actorId: input.actorId,
        reason: reason.value,
        referenceType: 'MANUAL_ADJUSTMENT' as const,
        referenceId: entryId, // R16: em ajuste manual, o proprio id da entrada
        now: this.clock.now(),
      };
      let request: AwardRequest;
      if (input.target === 'MEMBER') {
        const member = await this.members.findById(UniqueEntityId.restore(input.targetId));
        if (!member || !member.seasonId.equals(season.id)) {
          throw new NotFoundError('MEMBER_NOT_FOUND', 'Member not found in this season');
        }
        const buckets: XpBucketName[] = ['SEASON', 'WEEKLY', 'CLAN'];
        if (delta.value > 0) buckets.push('HISTORICAL'); // R7/R20: so credita o historico
        request = {
          ...base,
          buckets,
          memberId: member.id.value,
          userId: member.userId.value,
          clanId: member.clanId.value,
        };
      } else {
        const clan = await this.clans.findById(UniqueEntityId.restore(input.targetId));
        if (!clan || !clan.seasonId.equals(season.id)) {
          throw new NotFoundError('CLAN_NOT_FOUND', 'Clan not found in this season');
        }
        request = { ...base, buckets: ['CLAN'], clanId: clan.id.value };
      }
      const result = await this.awarder.award(request);
      const applied = input.target === 'MEMBER' ? result.applied.season : result.applied.clan;
      return {
        seasonId: season.id.value,
        record: { request, result } satisfies AwardRecord,
        appliedAmount: applied,
      };
    });

    await notifyAwards(this.notifier, seasonId, [record]);
    return { entryId: record.result.entryId, appliedAmount };
  }
}
