import { ForbiddenError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { UserRepository } from '../../../identity/application/ports/user.repository';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { resolveSeasonScope } from '../../../progression/application/season-scope';
import type { CardRepository } from '../ports/card.repository';

export type ListMemberCardsInput = { actorId: string; seasonId: string; memberId?: string };
export type ListMemberCardsOutput = {
  items: {
    cardId: string;
    memberId: string;
    memberName: string;
    type: string;
    reason: string;
    status: string;
    suspendedUntil: string | null;
    issuedAt: string;
    consumedAt: string | null;
    consumedBySubmissionId: string | null;
  }[];
};

export class ListMemberCardsUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly users: UserRepository,
    private readonly cards: CardRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: ListMemberCardsInput): Promise<ListMemberCardsOutput> {
    const scope = await resolveSeasonScope(
      this.seasons,
      this.members,
      input.seasonId,
      input.actorId,
    );
    let memberId = input.memberId;
    if (scope.role === 'PARTICIPANT') {
      // participante: apenas os proprios cartoes
      if (memberId !== undefined && memberId.toLowerCase() !== scope.member.id.value) {
        throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You can only see your own cards');
      }
      memberId = scope.member.id.value;
    }
    const cards = await this.cards.findBySeason(
      scope.season.id,
      memberId ? UniqueEntityId.restore(memberId) : undefined,
    );
    const members = new Map(
      (await this.members.findBySeason(scope.season.id)).map((m) => [m.id.value, m]),
    );
    const users = new Map(
      (
        await this.users.findManyByIds(
          [...members.values()].map((m) => UniqueEntityId.restore(m.userId.value)),
        )
      ).map((u) => [u.id.value, u.name.value]),
    );
    const now = this.clock.now();
    return {
      items: cards.map((c) => ({
        cardId: c.id.value,
        memberId: c.memberId.value,
        memberName: users.get(members.get(c.memberId.value)?.userId.value ?? '') ?? '',
        type: c.type.value,
        reason: c.reason,
        status: c.effectiveStatus(now),
        suspendedUntil: c.suspendedUntil?.toISOString() ?? null,
        issuedAt: c.issuedAt.toISOString(),
        consumedAt: c.consumedAt?.toISOString() ?? null,
        consumedBySubmissionId: c.consumedBySubmissionId?.value ?? null,
      })),
    };
  }
}
