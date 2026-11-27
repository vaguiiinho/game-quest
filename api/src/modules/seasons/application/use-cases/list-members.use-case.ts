import { ForbiddenError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonMemberRepository } from '../ports/season-member.repository';
import type { SeasonRepository } from '../ports/season.repository';
import type { UserDirectory } from '../ports/user-directory.port';
import { loadSeason } from '../season-guards';

export type ListMembersInput = { actorId: string; seasonId: string; clanId?: string };
export type ListMembersOutput = {
  items: {
    memberId: string;
    userId: string;
    name: string;
    clanId: string;
    seasonXp: number;
    weeklyXp: number;
    isWeeklyLeader: boolean;
    yellowCardPending: boolean;
    redCardUntil: string | null;
    rank: string;
  }[];
};

export class ListMembersUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly users: UserDirectory,
  ) {}

  async execute(input: ListMembersInput): Promise<ListMembersOutput> {
    const season = await loadSeason(this.seasons, input.seasonId);
    const actorId = UniqueEntityId.restore(input.actorId);
    if (
      !season.isOrganizedBy(actorId) &&
      !(await this.members.findByUserAndSeason(actorId, season.id))
    ) {
      throw new ForbiddenError('FORBIDDEN_SEASON_SCOPE', 'You have no access to this season');
    }
    const clanId = input.clanId ? UniqueEntityId.restore(input.clanId) : null;
    const members = (await this.members.findBySeason(season.id)).filter(
      (m) => !clanId || m.clanId.equals(clanId),
    );
    const users = new Map(
      (await this.users.findManyByIds(members.map((m) => m.userId.value))).map((u) => [u.id, u]),
    );

    return {
      items: members.map((m) => {
        const user = users.get(m.userId.value);
        return {
          memberId: m.id.value,
          userId: m.userId.value,
          name: user?.name ?? '',
          clanId: m.clanId.value,
          seasonXp: m.seasonXp,
          weeklyXp: m.weeklyXp,
          isWeeklyLeader: m.isWeeklyLeader,
          yellowCardPending: m.yellowCardPending,
          redCardUntil: m.redCardUntil?.toISOString() ?? null,
          rank: user?.rank ?? 'NOVICE',
        };
      }),
    };
  }
}
