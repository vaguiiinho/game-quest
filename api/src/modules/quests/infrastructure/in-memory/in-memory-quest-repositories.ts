import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { QuestRepository } from '../../application/ports/quest.repository';
import type {
  MemberInfo,
  SeasonInfo,
  SeasonLookup,
} from '../../application/ports/season-lookup.port';
import type { SubmissionRepository } from '../../application/ports/submission.repository';
import type { QuestScopeName } from '../../domain/quest-scope.vo';
import type { Quest, QuestStatus } from '../../domain/quest.entity';
import type { Submission } from '../../domain/submission.entity';

export class InMemoryQuestRepository implements QuestRepository {
  readonly items = new Map<string, Quest>();

  findById(id: UniqueEntityId): Promise<Quest | null> {
    return Promise.resolve(this.items.get(id.value) ?? null);
  }
  findBySeason(
    seasonId: UniqueEntityId,
    filter?: { status?: QuestStatus; scope?: QuestScopeName },
  ): Promise<Quest[]> {
    return Promise.resolve(
      [...this.items.values()].filter(
        (q) =>
          q.seasonId.equals(seasonId) &&
          (!filter?.status || q.status === filter.status) &&
          (!filter?.scope || q.scope.value === filter.scope),
      ),
    );
  }
  save(quest: Quest): Promise<void> {
    this.items.set(quest.id.value, quest);
    return Promise.resolve();
  }
}

export class InMemorySubmissionRepository implements SubmissionRepository {
  readonly items = new Map<string, Submission>();

  findById(id: UniqueEntityId): Promise<Submission | null> {
    return Promise.resolve(this.items.get(id.value) ?? null);
  }
  findByIdForUpdate(id: UniqueEntityId): Promise<Submission | null> {
    return this.findById(id);
  }
  findByQuestAndClan(questId: UniqueEntityId, clanId: UniqueEntityId): Promise<Submission[]> {
    return Promise.resolve(
      [...this.items.values()].filter(
        (s) =>
          s.scope === 'INDIVIDUAL_GLOBAL' && s.questId.equals(questId) && s.clanId.equals(clanId),
      ),
    );
  }
  listPending(
    seasonId: UniqueEntityId,
    options: {
      scope?: QuestScopeName;
      after?: { submittedAt: Date; id: string };
      limit: number;
    },
  ): Promise<Submission[]> {
    const after = options.after;
    return Promise.resolve(
      [...this.items.values()]
        .filter(
          (s) =>
            s.seasonId.equals(seasonId) &&
            s.status === 'PENDING' &&
            (!options.scope || s.scope === options.scope),
        )
        .sort(
          (a, b) =>
            a.submittedAt.getTime() - b.submittedAt.getTime() ||
            a.id.value.localeCompare(b.id.value),
        )
        .filter(
          (s) =>
            !after ||
            s.submittedAt.getTime() > after.submittedAt.getTime() ||
            (s.submittedAt.getTime() === after.submittedAt.getTime() && s.id.value > after.id),
        )
        .slice(0, options.limit),
    );
  }
  findActiveByMember(
    questId: UniqueEntityId,
    memberId: UniqueEntityId,
  ): Promise<Submission | null> {
    return Promise.resolve(
      [...this.items.values()].find(
        (s) =>
          s.questId.equals(questId) &&
          s.memberId?.equals(memberId) === true &&
          s.status !== 'REJECTED',
      ) ?? null,
    );
  }
  findActiveByClan(questId: UniqueEntityId, clanId: UniqueEntityId): Promise<Submission | null> {
    return Promise.resolve(
      [...this.items.values()].find(
        (s) =>
          s.scope === 'CLAN_COLLECTIVE' &&
          s.questId.equals(questId) &&
          s.clanId.equals(clanId) &&
          s.status !== 'REJECTED',
      ) ?? null,
    );
  }
  findMine(
    questIds: UniqueEntityId[],
    memberId: UniqueEntityId,
    clanId: UniqueEntityId,
  ): Promise<Submission[]> {
    return Promise.resolve(
      [...this.items.values()]
        .filter(
          (s) =>
            questIds.some((q) => q.equals(s.questId)) &&
            (s.scope === 'INDIVIDUAL_GLOBAL'
              ? s.memberId?.equals(memberId) === true
              : s.clanId.equals(clanId)),
        )
        .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime()),
    );
  }
  save(submission: Submission): Promise<void> {
    const key = submission.activeKey;
    if (key !== null) {
      const clash = [...this.items.values()].find(
        (s) => s.activeKey === key && !s.id.equals(submission.id),
      );
      if (clash)
        return Promise.reject(
          new ConflictError(
            'ALREADY_SUBMITTED',
            'There is already an active submission for this quest',
          ),
        );
    }
    this.items.set(submission.id.value, submission);
    return Promise.resolve();
  }
}

/** SeasonLookup de teste, populado diretamente. */
export class InMemorySeasonLookup implements SeasonLookup {
  readonly seasons = new Map<string, SeasonInfo>();
  readonly members: (MemberInfo & { seasonId: string })[] = [];
  readonly clanNames = new Map<string, string>();
  readonly userNames = new Map<string, string>();

  findSeason(seasonId: string): Promise<SeasonInfo | null> {
    return Promise.resolve(this.seasons.get(seasonId) ?? null);
  }
  findMemberByUser(seasonId: string, userId: string): Promise<MemberInfo | null> {
    return Promise.resolve(
      this.members.find((m) => m.seasonId === seasonId && m.userId === userId) ?? null,
    );
  }
  clanHasLeader(seasonId: string, clanId: string): Promise<boolean> {
    return Promise.resolve(
      this.members.some((m) => m.seasonId === seasonId && m.clanId === clanId && m.isWeeklyLeader),
    );
  }
  findClanName(clanId: string): Promise<string | null> {
    return Promise.resolve(this.clanNames.get(clanId) ?? null);
  }
  findUserName(userId: string): Promise<string | null> {
    return Promise.resolve(this.userNames.get(userId) ?? null);
  }
}
