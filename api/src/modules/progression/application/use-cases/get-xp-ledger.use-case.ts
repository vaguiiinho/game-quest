import { ForbiddenError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { decodeCursor, encodeCursor } from '../../../../shared/application/cursor';
import type { UserRepository } from '../../../identity/application/ports/user.repository';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { resolveSeasonScope } from '../season-scope';
import type { XpLedgerRepository } from '../ports/xp-ledger.repository';

export const LEDGER_PAGE_SIZE = 20;

export type GetXpLedgerInput = {
  actorId: string;
  seasonId: string;
  memberId?: string;
  clanId?: string;
  cursor?: string;
};
export type GetXpLedgerOutput = {
  items: {
    entryId: string;
    type: string;
    amount: number;
    buckets: string[];
    appliedAmounts: { season: number; weekly: number; clan: number; historical: number };
    reason: string;
    referenceType: string;
    referenceId: string;
    memberId: string | null;
    clanId: string | null;
    actorName: string;
    createdAt: string;
  }[];
  nextCursor: string | null;
};

export class GetXpLedgerUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly ledger: XpLedgerRepository,
    private readonly users: UserRepository,
  ) {}

  async execute(input: GetXpLedgerInput): Promise<GetXpLedgerOutput> {
    const scope = await resolveSeasonScope(
      this.seasons,
      this.members,
      input.seasonId,
      input.actorId,
    );
    let clanId = input.clanId;
    if (scope.role === 'PARTICIPANT') {
      // participante: apenas os proprios lancamentos e os do seu cla
      const own = scope.member.clanId.value;
      if (clanId !== undefined && clanId !== own) {
        throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You can only see your own clan ledger');
      }
      clanId = own;
      if (input.memberId) {
        const target = await this.members.findById(UniqueEntityId.restore(input.memberId));
        if (!target || target.clanId.value !== own) {
          throw new ForbiddenError(
            'FORBIDDEN_SEASON_SCOPE',
            'You can only see your own clan ledger',
          );
        }
      }
    }
    const cursor = decodeCursor(input.cursor);
    const rows = await this.ledger.list({
      seasonId: scope.season.id.value,
      memberId: input.memberId,
      clanId,
      after: cursor ? { createdAt: cursor.at, id: cursor.id } : undefined,
      limit: LEDGER_PAGE_SIZE + 1,
    });
    const page = rows.slice(0, LEDGER_PAGE_SIZE);
    const actors = new Map(
      (
        await this.users.findManyByIds(
          [...new Set(page.map((e) => e.actorId.value))].map((id) => UniqueEntityId.restore(id)),
        )
      ).map((u) => [u.id.value, u.name.value]),
    );
    const last = page[page.length - 1];
    return {
      items: page.map((e) => ({
        entryId: e.id.value,
        type: e.type,
        amount: e.amount,
        buckets: e.buckets.toArray(),
        appliedAmounts: e.applied,
        reason: e.reason,
        referenceType: e.referenceType,
        referenceId: e.referenceId.value,
        memberId: e.memberId?.value ?? null,
        clanId: e.clanId?.value ?? null,
        actorName: actors.get(e.actorId.value) ?? '',
        createdAt: e.createdAt.toISOString(),
      })),
      nextCursor:
        rows.length > LEDGER_PAGE_SIZE && last ? encodeCursor(last.createdAt, last.id.value) : null,
    };
  }
}
