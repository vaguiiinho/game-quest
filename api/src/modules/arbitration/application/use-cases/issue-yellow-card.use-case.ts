import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { RealtimeNotifier } from '../../../../shared/application/ports/realtime-notifier.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { notifySafely } from '../../../../shared/application/notify-safely';
import { ConflictError, NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { Reason } from '../../../../shared/domain/value-objects/reason.vo';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { assertOrganizer, loadSeasonForShare } from '../../../seasons/application/season-guards';
import { Card } from '../../domain/card.entity';
import type { CardRepository } from '../ports/card.repository';

export type IssueYellowCardInput = {
  actorId: string;
  seasonId?: string;
  memberId: string;
  reason: string;
};
export type IssueYellowCardOutput = { cardId: string; type: string; issuedAt: string };

/** R10: amarelo com motivo; no maximo 1 pendente por membro. */
export class IssueYellowCardUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly cards: CardRepository,
    private readonly uow: UnitOfWork,
    private readonly notifier: RealtimeNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(input: IssueYellowCardInput): Promise<IssueYellowCardOutput> {
    const reason = Reason.create(input.reason);
    const now = this.clock.now();
    const { card, userId } = await this.uow.run(async () => {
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
      if (member.yellowCardPending) {
        throw new ConflictError(
          'YELLOW_CARD_ALREADY_PENDING',
          'The member already has a pending yellow card',
        );
      }
      const issued = Card.issueYellow({
        seasonId: season.id,
        memberId: member.id,
        reason,
        issuedById: UniqueEntityId.restore(input.actorId),
        now,
      });
      member.receiveYellowCard();
      await this.cards.save(issued);
      await this.members.save(member);
      return { card: issued, userId: member.userId.value };
    });

    await notifySafely(() =>
      this.notifier.cardIssued({
        seasonId: card.seasonId.value,
        cardId: card.id.value,
        memberId: card.memberId.value,
        userId,
        type: 'YELLOW',
        suspendedUntil: null,
        reason: card.reason,
      }),
    );
    return { cardId: card.id.value, type: card.type.value, issuedAt: card.issuedAt.toISOString() };
  }
}
