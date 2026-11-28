import type { ObjectStorage } from '../../../../shared/application/ports/object-storage.port';
import type { UserRepository } from '../../../identity/application/ports/user.repository';
import type { ClanRepository } from '../../../seasons/application/ports/clan.repository';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { resolveCrestUrl } from '../../../seasons/application/crest-url';
import { resolveSeasonScope } from '../season-scope';

export const LEADERBOARD_MEMBER_LIMIT = 50;

export type GetLeaderboardInput = { actorId: string; seasonId: string };
export type GetLeaderboardOutput = {
  clans: {
    clanId: string;
    name: string;
    colorHex: string;
    crestUrl: string | null;
    memberCount: number;
    totalXp: number;
    position: number;
  }[];
  members: {
    memberId: string;
    userId: string;
    name: string;
    clanId: string;
    seasonXp: number;
    rank: string;
    isWeeklyLeader: boolean;
    position: number;
  }[];
};

export class GetLeaderboardUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly clans: ClanRepository,
    private readonly users: UserRepository,
    private readonly storage: ObjectStorage,
  ) {}

  async execute(input: GetLeaderboardInput): Promise<GetLeaderboardOutput> {
    const { season } = await resolveSeasonScope(
      this.seasons,
      this.members,
      input.seasonId,
      input.actorId,
    );
    const [clans, members] = await Promise.all([
      this.clans.findBySeason(season.id),
      this.members.findBySeason(season.id),
    ]);
    const top = [...members]
      .sort((a, b) => b.seasonXp - a.seasonXp || a.joinedAt.getTime() - b.joinedAt.getTime())
      .slice(0, LEADERBOARD_MEMBER_LIMIT);
    const users = new Map(
      (await this.users.findManyByIds(top.map((m) => UniqueEntityId.restore(m.userId.value)))).map(
        (u) => [u.id.value, u],
      ),
    );
    return {
      clans: await Promise.all(
        [...clans]
          .sort((a, b) => b.totalXp - a.totalXp || a.name.value.localeCompare(b.name.value))
          .map(async (c, i) => ({
            clanId: c.id.value,
            name: c.name.value,
            colorHex: c.colorHex.value,
            crestUrl: await resolveCrestUrl(this.storage, c.crestKey),
            memberCount: members.filter((m) => m.clanId.equals(c.id)).length,
            totalXp: c.totalXp,
            position: i + 1,
          })),
      ),
      members: top.map((m, i) => ({
        memberId: m.id.value,
        userId: m.userId.value,
        name: users.get(m.userId.value)?.name.value ?? '',
        clanId: m.clanId.value,
        seasonXp: m.seasonXp,
        rank: users.get(m.userId.value)?.rank.value ?? 'NOVICE',
        isWeeklyLeader: m.isWeeklyLeader,
        position: i + 1,
      })),
    };
  }
}
