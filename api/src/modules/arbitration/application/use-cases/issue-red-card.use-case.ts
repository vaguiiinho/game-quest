import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { RealtimeNotifier } from '../../../../shared/application/ports/realtime-notifier.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import type { WeekCalendar } from '../../../../shared/application/ports/week-calendar.port';
import { notifySafely } from '../../../../shared/application/notify-safely';
import { NotFoundError, ValidationError } from '../../../../shared/domain/errors/domain-error';
import { Reason } from '../../../../shared/domain/value-objects/reason.vo';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { assertOrganizer, loadSeasonForShare } from '../../../seasons/application/season-guards';
import { Card } from '../../domain/card.entity';
import { SuspensionPeriod } from '../../domain/suspension-period.vo';
import type { CardRepository } from '../ports/card.repository';
import type { RedCardExpiryScheduler } from '../ports/red-card-expiry-scheduler.port';

export type IssueRedCardInput = {
  actorId: string;
  /** Quando informado, o membro precisa pertencer a esta temporada. */
  seasonId?: string;
  memberId: string;
  reason: string;
  suspendedUntil: string;
};
export type IssueRedCardOutput = { cardId: string; type: string; suspendedUntil: string };

/** R11: vermelho com motivo e prazo (<= 30 dias); retira a lideranca e agenda a expiracao. */
export class IssueRedCardUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly cards: CardRepository,
    private readonly scheduler: RedCardExpiryScheduler,
    private readonly calendar: WeekCalendar,
    private readonly uow: UnitOfWork,
    private readonly notifier: RealtimeNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(input: IssueRedCardInput): Promise<IssueRedCardOutput> {
    const reason = Reason.create(input.reason);
    const now = this.clock.now();
    const until = new Date(input.suspendedUntil);
    if (Number.isNaN(until.getTime())) {
      throw new ValidationError(
        'suspendedUntil must be a valid ISO date',
        'INVALID_SUSPENSION_PERIOD',
      );
    }
    const period = SuspensionPeriod.create(until, now);

    const outcome = await this.uow.run(async () => {
      const memberId = UniqueEntityId.restore(input.memberId);
      const found = await this.members.findById(memberId);
      if (!found || (input.seasonId && found.seasonId.value !== input.seasonId.toLowerCase())) {
        throw new NotFoundError('MEMBER_NOT_FOUND', 'Member not found');
      }
      const season = await loadSeasonForShare(this.seasons, found.seasonId.value);
      const member = await this.members.findByIdForUpdate(memberId);
      if (!member) throw new NotFoundError('MEMBER_NOT_FOUND', 'Member not found');
      assertOrganizer(season, input.actorId);
      season.assertActive();
      const wasLeader = member.isWeeklyLeader;
      const card = Card.issueRed({
        seasonId: season.id,
        memberId: member.id,
        reason,
        period,
        issuedById: UniqueEntityId.restore(input.actorId),
        now,
      });
      member.applyRedCard(period.until); // mantem o maior prazo e retira a lideranca
      await this.cards.save(card);
      await this.members.save(member);
      return {
        card,
        userId: member.userId.value,
        clanId: member.clanId.value,
        wasLeader,
        weekStart: this.calendar.weekStartOf(now, season.rules.timezone),
      };
    });

    const { card } = outcome;
    // O agendamento apos o commit e seguro: a suspensao e checada de forma lazy (ADR 0001).
    await notifySafely(() => this.scheduler.scheduleExpiry(card.id.value, period.until));
    await notifySafely(() =>
      this.notifier.cardIssued({
        seasonId: card.seasonId.value,
        cardId: card.id.value,
        memberId: card.memberId.value,
        userId: outcome.userId,
        type: 'RED',
        suspendedUntil: period.until.toISOString(),
        reason: card.reason,
      }),
    );
    if (outcome.wasLeader) {
      await notifySafely(() =>
        this.notifier.leaderChanged({
          seasonId: card.seasonId.value,
          clanId: outcome.clanId,
          userId: null,
          weekStart: outcome.weekStart.toISOString(),
        }),
      );
    }
    return {
      cardId: card.id.value,
      type: card.type.value,
      suspendedUntil: period.until.toISOString(),
    };
  }
}
