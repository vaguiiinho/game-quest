import type { ObjectStorage } from '../../../../shared/application/ports/object-storage.port';
import { ForbiddenError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonRulesPrimitives } from '../../domain/season-rules.vo';
import type { ClanRepository } from '../ports/clan.repository';
import type { SeasonMemberRepository } from '../ports/season-member.repository';
import type { SeasonRepository } from '../ports/season.repository';
import type { UserDirectory } from '../ports/user-directory.port';
import { resolveCrestUrl } from '../crest-url';
import { loadSeason } from '../season-guards';

export type GetSeasonInput = { actorId: string; seasonId: string };
export type GetSeasonOutput = {
  seasonId: string;
  name: string;
  status: string;
  startsAt: string;
  endsAt: string;
  rules: SeasonRulesPrimitives;
  role: string;
  myClanId: string | null;
  clans: {
    clanId: string;
    name: string;
    colorHex: string;
    crestUrl: string | null;
    totalXp: number;
    memberCount: number;
    leaderUserId: string | null;
    leaderMemberId: string | null;
    leaderName: string | null;
  }[];
};

export class GetSeasonUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly clans: ClanRepository,
    private readonly members: SeasonMemberRepository,
    private readonly storage: ObjectStorage,
    private readonly users: UserDirectory,
  ) {}

  async execute(input: GetSeasonInput): Promise<GetSeasonOutput> {
    const season = await loadSeason(this.seasons, input.seasonId);
    const actorId = UniqueEntityId.restore(input.actorId);
    const isOrganizer = season.isOrganizedBy(actorId);
    const me = isOrganizer ? null : await this.members.findByUserAndSeason(actorId, season.id);
    if (!isOrganizer && !me)
      throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You have no access to this season');

    const [clans, members] = await Promise.all([
      this.clans.findBySeason(season.id),
      this.members.findBySeason(season.id),
    ]);
    const leaders = clans.flatMap((clan) =>
      members.filter((m) => m.clanId.equals(clan.id) && m.isWeeklyLeader),
    );
    const leaderNames = new Map(
      (await this.users.findManyByIds(leaders.map((m) => m.userId.value))).map((u) => [
        u.id,
        u.name,
      ]),
    );
    return {
      seasonId: season.id.value,
      name: season.name.value,
      status: season.status,
      startsAt: season.period.start.toISOString(),
      endsAt: season.period.end.toISOString(),
      rules: season.rules.toPrimitives(),
      role: isOrganizer ? 'ORGANIZER' : 'PARTICIPANT',
      myClanId: me?.clanId.value ?? null,
      clans: await Promise.all(
        clans.map(async (clan) => {
          const clanMembers = members.filter((m) => m.clanId.equals(clan.id));
          const leader = clanMembers.find((m) => m.isWeeklyLeader);
          return {
            clanId: clan.id.value,
            name: clan.name.value,
            colorHex: clan.colorHex.value,
            crestUrl: await resolveCrestUrl(this.storage, clan.crestKey),
            totalXp: clan.totalXp,
            memberCount: clanMembers.length,
            leaderUserId: leader?.userId.value ?? null,
            leaderMemberId: leader?.id.value ?? null,
            leaderName: leader ? (leaderNames.get(leader.userId.value) ?? null) : null,
          };
        }),
      ),
    };
  }
}
