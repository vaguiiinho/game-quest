import { NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { UserRepository } from '../../../identity/application/ports/user.repository';
import type { ClanRepository } from '../../../seasons/application/ports/clan.repository';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { ClanQuestBonusRepository } from '../../application/ports/clan-quest-bonus.repository';
import type {
  MemberCounterResult,
  XpCounterRepository,
} from '../../application/ports/xp-counter.repository';
import type { LedgerQuery, XpLedgerRepository } from '../../application/ports/xp-ledger.repository';
import type { WeeklyLeaderLogRepository } from '../../application/ports/weekly-leader-log.repository';
import type { WeeklyLeaderLog } from '../../domain/weekly-leader-log.entity';
import type { XpLedgerEntry } from '../../domain/xp-ledger-entry.entity';

const uuid = (v: string): UniqueEntityId => UniqueEntityId.restore(v);

/** Contadores em memoria: delegam o piso zero as entidades (mesma regra do UPDATE GREATEST). */
export class InMemoryXpCounterRepository implements XpCounterRepository {
  constructor(
    private readonly members: SeasonMemberRepository,
    private readonly clans: ClanRepository,
    private readonly users: UserRepository,
  ) {}

  async applyToMember(
    memberId: string,
    delta: { season: number; weekly: number },
  ): Promise<MemberCounterResult> {
    const member = await this.members.findById(uuid(memberId));
    if (!member) throw new NotFoundError('MEMBER_NOT_FOUND', 'Member not found');
    const applied = member.applyXp(delta);
    await this.members.save(member);
    return {
      appliedSeason: applied.season,
      appliedWeekly: applied.weekly,
      seasonXp: member.seasonXp,
      weeklyXp: member.weeklyXp,
    };
  }

  async applyToClan(clanId: string, delta: number): Promise<{ applied: number; totalXp: number }> {
    const clan = await this.clans.findById(uuid(clanId));
    if (!clan) throw new NotFoundError('CLAN_NOT_FOUND', 'Clan not found');
    const applied = clan.applyXp(delta);
    await this.clans.save(clan);
    return { applied, totalXp: clan.totalXp };
  }

  async addHistoricalXp(
    userId: string,
    amount: number,
  ): Promise<{ previousXp: number; historicalXp: number }> {
    const user = await this.users.findById(uuid(userId));
    if (!user) throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    const previousXp = user.historicalXp;
    user.addHistoricalXp(amount); // recalcula a patente (R15)
    await this.users.save(user);
    return { previousXp, historicalXp: user.historicalXp };
  }

  setUserRank(): Promise<void> {
    return Promise.resolve(); // a entidade User ja recalcula a patente em addHistoricalXp
  }

  async resetWeeklyForClan(clanId: string): Promise<void> {
    const clan = uuid(clanId);
    for (const member of await this.membersOfClan(clan)) member.resetWeekly();
  }

  private async membersOfClan(clanId: UniqueEntityId) {
    const clan = await this.clans.findById(clanId);
    if (!clan) return [];
    return (await this.members.findBySeason(clan.seasonId)).filter((m) => m.clanId.equals(clanId));
  }
}

export class InMemoryXpLedgerRepository implements XpLedgerRepository {
  readonly items: XpLedgerEntry[] = [];

  add(entry: XpLedgerEntry): Promise<void> {
    this.items.push(entry);
    return Promise.resolve();
  }

  list(query: LedgerQuery): Promise<XpLedgerEntry[]> {
    const after = query.after;
    const sorted = this.items
      .filter(
        (e) =>
          e.seasonId.value === query.seasonId &&
          (!query.memberId || e.memberId?.value === query.memberId) &&
          (!query.clanId || e.clanId?.value === query.clanId),
      )
      .map((e, index) => ({ e, index }))
      // createdAt desc; empate: a insercao mais recente primeiro (equivale a `id` desc em ordem estavel)
      .sort((a, b) => b.e.createdAt.getTime() - a.e.createdAt.getTime() || b.index - a.index)
      .map(({ e }) => e);
    const start = after ? sorted.findIndex((e) => e.id.value === after.id) + 1 : 0;
    return Promise.resolve(sorted.slice(start, start + query.limit));
  }
}

export class InMemoryWeeklyLeaderLogRepository implements WeeklyLeaderLogRepository {
  readonly items: WeeklyLeaderLog[] = [];

  addAutoIfAbsent(log: WeeklyLeaderLog): Promise<boolean> {
    if (this.items.some((l) => l.rolloverKey !== null && l.rolloverKey === log.rolloverKey)) {
      return Promise.resolve(false);
    }
    this.items.push(log);
    return Promise.resolve(true);
  }

  add(log: WeeklyLeaderLog): Promise<void> {
    this.items.push(log);
    return Promise.resolve();
  }

  findLatestByClan(
    seasonId: UniqueEntityId,
    clanId: UniqueEntityId,
  ): Promise<WeeklyLeaderLog | null> {
    const mine = this.items.filter((l) => l.seasonId.equals(seasonId) && l.clanId.equals(clanId));
    return Promise.resolve(mine[mine.length - 1] ?? null);
  }

  save(): Promise<void> {
    return Promise.resolve(); // entidades em memoria sao mutadas por referencia
  }
}

export class InMemoryClanQuestBonusRepository implements ClanQuestBonusRepository {
  readonly items: { questId: string; clanId: string; ledgerEntryId: string }[] = [];

  exists(questId: string, clanId: string): Promise<boolean> {
    return Promise.resolve(this.items.some((b) => b.questId === questId && b.clanId === clanId));
  }

  add(input: { questId: string; clanId: string; ledgerEntryId: string }): Promise<void> {
    this.items.push(input);
    return Promise.resolve();
  }
}
