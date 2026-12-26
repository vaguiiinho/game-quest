import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { ClanRepository } from '../../application/ports/clan.repository';
import type { SeasonHighlightsSource } from '../../application/ports/season-highlights-source.port';
import type { SeasonJobScheduler } from '../../application/ports/season-job-scheduler.port';
import type { SeasonMemberRepository } from '../../application/ports/season-member.repository';
import type { SeasonResultRepository } from '../../application/ports/season-result.repository';
import type { SeasonRepository } from '../../application/ports/season.repository';
import type { UserDirectory, UserSummary } from '../../application/ports/user-directory.port';
import type { Clan } from '../../domain/clan.entity';
import type { MemberHighlightStat, SeasonResultSnapshot } from '../../domain/season-highlights';
import type { SeasonMember } from '../../domain/season-member.entity';
import type { Season } from '../../domain/season.entity';

export class InMemorySeasonRepository implements SeasonRepository {
  readonly items = new Map<string, Season>();

  findById(id: UniqueEntityId): Promise<Season | null> {
    return Promise.resolve(this.items.get(id.value) ?? null);
  }
  findByIdForUpdate(id: UniqueEntityId): Promise<Season | null> {
    return this.findById(id);
  }
  findByIdForShare(id: UniqueEntityId): Promise<Season | null> {
    return this.findById(id);
  }
  findManyByIds(ids: UniqueEntityId[]): Promise<Season[]> {
    return Promise.resolve(ids.flatMap((id) => this.items.get(id.value) ?? []));
  }
  listByOrganizer(organizerId: UniqueEntityId): Promise<Season[]> {
    return Promise.resolve(
      [...this.items.values()].filter((s) => s.organizerId.equals(organizerId)),
    );
  }
  save(season: Season): Promise<void> {
    this.items.set(season.id.value, season);
    return Promise.resolve();
  }
}

export class InMemoryClanRepository implements ClanRepository {
  readonly items = new Map<string, Clan>();

  findById(id: UniqueEntityId): Promise<Clan | null> {
    return Promise.resolve(this.items.get(id.value) ?? null);
  }
  findByIdForUpdate(id: UniqueEntityId): Promise<Clan | null> {
    return this.findById(id);
  }
  findBySeason(seasonId: UniqueEntityId): Promise<Clan[]> {
    return Promise.resolve([...this.items.values()].filter((c) => c.seasonId.equals(seasonId)));
  }
  save(clan: Clan): Promise<void> {
    this.items.set(clan.id.value, clan);
    return Promise.resolve();
  }
}

export class InMemorySeasonMemberRepository implements SeasonMemberRepository {
  readonly items = new Map<string, SeasonMember>();

  findById(id: UniqueEntityId): Promise<SeasonMember | null> {
    return Promise.resolve(this.items.get(id.value) ?? null);
  }
  findByIdForUpdate(id: UniqueEntityId): Promise<SeasonMember | null> {
    return this.findById(id);
  }
  findByUserAndSeason(
    userId: UniqueEntityId,
    seasonId: UniqueEntityId,
  ): Promise<SeasonMember | null> {
    return Promise.resolve(
      [...this.items.values()].find(
        (m) => m.userId.equals(userId) && m.seasonId.equals(seasonId),
      ) ?? null,
    );
  }
  findBySeason(seasonId: UniqueEntityId): Promise<SeasonMember[]> {
    return Promise.resolve([...this.items.values()].filter((m) => m.seasonId.equals(seasonId)));
  }
  findByUser(userId: UniqueEntityId): Promise<SeasonMember[]> {
    return Promise.resolve([...this.items.values()].filter((m) => m.userId.equals(userId)));
  }
  async add(member: SeasonMember): Promise<void> {
    if (await this.findByUserAndSeason(member.userId, member.seasonId)) {
      throw new ConflictError('ALREADY_ENROLLED', 'User is already enrolled in this season');
    }
    this.items.set(member.id.value, member);
  }
  save(member: SeasonMember): Promise<void> {
    this.items.set(member.id.value, member);
    return Promise.resolve();
  }
  setWeeklyLeader(id: UniqueEntityId, isLeader: boolean): Promise<void> {
    this.items.get(id.value)?.setLeader(isLeader);
    return Promise.resolve();
  }
  remove(id: UniqueEntityId): Promise<void> {
    this.items.delete(id.value);
    return Promise.resolve();
  }
}

export class InMemorySeasonResultRepository implements SeasonResultRepository {
  readonly items = new Map<string, SeasonResultSnapshot>();

  save(result: SeasonResultSnapshot): Promise<void> {
    this.items.set(result.seasonId, result);
    return Promise.resolve();
  }
  findBySeason(seasonId: UniqueEntityId): Promise<SeasonResultSnapshot | null> {
    return Promise.resolve(this.items.get(seasonId.value) ?? null);
  }
}

export class InMemoryUserDirectory implements UserDirectory {
  readonly users = new Map<string, UserSummary>();

  add(user: UserSummary): void {
    this.users.set(user.id, user);
  }
  findById(id: string): Promise<UserSummary | null> {
    return Promise.resolve(this.users.get(id) ?? null);
  }
  lockById(): Promise<void> {
    return Promise.resolve();
  }
  findByEmail(email: string): Promise<UserSummary | null> {
    return Promise.resolve([...this.users.values()].find((u) => u.email === email) ?? null);
  }
  findManyByIds(ids: string[]): Promise<UserSummary[]> {
    return Promise.resolve(ids.flatMap((id) => this.users.get(id) ?? []));
  }
}

export class StubSeasonHighlightsSource implements SeasonHighlightsSource {
  stats: MemberHighlightStat[] = [];
  loadMemberStats(): Promise<MemberHighlightStat[]> {
    return Promise.resolve(this.stats);
  }
}

/** Registra chamadas ao agendador (testes). */
export class RecordingSeasonJobScheduler implements SeasonJobScheduler {
  readonly scheduled: { seasonId: string; timezone: string }[] = [];
  readonly cancelled: string[] = [];

  scheduleWeeklyRollover(seasonId: string, timezone: string): Promise<void> {
    this.scheduled.push({ seasonId, timezone });
    return Promise.resolve();
  }
  cancelWeeklyRollover(seasonId: string): Promise<void> {
    this.cancelled.push(seasonId);
    return Promise.resolve();
  }
}
