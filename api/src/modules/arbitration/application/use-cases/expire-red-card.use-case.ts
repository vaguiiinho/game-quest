import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { RealtimeNotifier } from '../../../../shared/application/ports/realtime-notifier.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { notifySafely } from '../../../../shared/application/notify-safely';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { CardRepository } from '../ports/card.repository';

export type ExpireRedCardInput = { cardId: string };
export type ExpireRedCardOutput = { cardId: string; status: string; expired: boolean };

/**
 * Chamado pelo worker no `suspendedUntil`. Idempotente: no-op se o cartao nao existe, ja expirou
 * ou o prazo ainda nao venceu. So emite `card:expired` quando o membro foi realmente liberado
 * (`redCardUntil <= now`): um vermelho posterior mantem a suspensao.
 */
export class ExpireRedCardUseCase {
  constructor(
    private readonly cards: CardRepository,
    private readonly members: SeasonMemberRepository,
    private readonly uow: UnitOfWork,
    private readonly notifier: RealtimeNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(input: ExpireRedCardInput): Promise<ExpireRedCardOutput> {
    const now = this.clock.now();
    const outcome = await this.uow.run(async () => {
      const card = await this.cards.findById(UniqueEntityId.restore(input.cardId));
      if (!card) return null;
      if (!card.canExpire(now)) return { card, expired: false, released: null };
      card.expire(now);
      await this.cards.save(card);
      const member = await this.members.findById(card.memberId);
      const released = member !== null && !member.isSuspended(now) ? member : null;
      return { card, expired: true, released };
    });

    if (!outcome) return { cardId: input.cardId, status: 'NOT_FOUND', expired: false };
    const { card, released } = outcome;
    if (released) {
      await notifySafely(() =>
        this.notifier.cardExpired({
          seasonId: card.seasonId.value,
          cardId: card.id.value,
          memberId: card.memberId.value,
          userId: released.userId.value,
        }),
      );
    }
    return { cardId: card.id.value, status: card.status, expired: outcome.expired };
  }
}
