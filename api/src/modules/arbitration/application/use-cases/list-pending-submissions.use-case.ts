import { decodeCursor, encodeCursor } from '../../../../shared/application/cursor';
import type { Clock } from '../../../../shared/application/ports/clock.port';
import { ValidationError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { UserRepository } from '../../../identity/application/ports/user.repository';
import type { QuestRepository } from '../../../quests/application/ports/quest.repository';
import type { SubmissionRepository } from '../../../quests/application/ports/submission.repository';
import type { ClanRepository } from '../../../seasons/application/ports/clan.repository';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { assertOrganizer, loadSeason } from '../../../seasons/application/season-guards';

export const PENDING_PAGE_SIZE = 20;

export type ListPendingSubmissionsInput = {
  actorId: string;
  seasonId: string;
  scope?: string;
  cursor?: string;
};
export type ListPendingSubmissionsOutput = {
  items: {
    submissionId: string;
    questTitle: string;
    scope: string;
    authorName: string;
    clanName: string;
    isLate: boolean;
    submittedAt: string;
    evidenceCount: number;
    authorSuspended: boolean;
  }[];
  nextCursor: string | null;
};

/** Fila de avaliacao FIFO por `submittedAt` (organizador da temporada). */
export class ListPendingSubmissionsUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly submissions: SubmissionRepository,
    private readonly quests: QuestRepository,
    private readonly members: SeasonMemberRepository,
    private readonly clans: ClanRepository,
    private readonly users: UserRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: ListPendingSubmissionsInput): Promise<ListPendingSubmissionsOutput> {
    const season = await loadSeason(this.seasons, input.seasonId);
    assertOrganizer(season, input.actorId);
    if (
      input.scope !== undefined &&
      input.scope !== 'INDIVIDUAL_GLOBAL' &&
      input.scope !== 'CLAN_COLLECTIVE'
    ) {
      throw new ValidationError('Invalid scope', 'INVALID_QUEST_SCOPE');
    }
    const cursor = decodeCursor(input.cursor);
    const rows = await this.submissions.listPending(season.id, {
      scope: input.scope,
      after: cursor ? { submittedAt: cursor.at, id: cursor.id } : undefined,
      limit: PENDING_PAGE_SIZE + 1,
    });
    const page = rows.slice(0, PENDING_PAGE_SIZE);

    const [quests, clans, members, authors] = await Promise.all([
      this.quests.findBySeason(season.id),
      this.clans.findBySeason(season.id),
      this.members.findBySeason(season.id),
      this.users.findManyByIds(
        [...new Set(page.map((s) => s.submittedByUserId.value))].map((id) =>
          UniqueEntityId.restore(id),
        ),
      ),
    ]);
    const now = this.clock.now();
    const questTitle = new Map(quests.map((q) => [q.id.value, q.title.value]));
    const clanName = new Map(clans.map((c) => [c.id.value, c.name.value]));
    const memberById = new Map(members.map((m) => [m.id.value, m]));
    const authorName = new Map(authors.map((u) => [u.id.value, u.name.value]));
    const last = page[page.length - 1];

    return {
      items: page.map((s) => ({
        submissionId: s.id.value,
        questTitle: questTitle.get(s.questId.value) ?? '',
        scope: s.scope,
        authorName: authorName.get(s.submittedByUserId.value) ?? '',
        clanName: clanName.get(s.clanId.value) ?? '',
        isLate: s.isLate,
        submittedAt: s.submittedAt.toISOString(),
        evidenceCount: s.evidenceKeys.length,
        authorSuspended: s.memberId
          ? (memberById.get(s.memberId.value)?.isSuspended(now) ?? false)
          : false,
      })),
      nextCursor:
        rows.length > PENDING_PAGE_SIZE && last
          ? encodeCursor(last.submittedAt, last.id.value)
          : null,
    };
  }
}
