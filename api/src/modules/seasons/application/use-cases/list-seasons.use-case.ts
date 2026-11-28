import { canOrganize } from '../../../../shared/domain/roles';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Season } from '../../domain/season.entity';
import type { ClanRepository } from '../ports/clan.repository';
import type { SeasonMemberRepository } from '../ports/season-member.repository';
import type { SeasonRepository } from '../ports/season.repository';
import type { UserDirectory } from '../ports/user-directory.port';

export type ListSeasonsInput = { actorId: string };
export type ListSeasonsOutput = {
  items: {
    seasonId: string;
    name: string;
    status: string;
    startsAt: string;
    endsAt: string;
    /** Papel NA temporada (`ORGANIZER` | `PARTICIPANT`); admin dono => `ORGANIZER`. */
    role: string;
    /** Clas sem lider vigente (DRAFT/ACTIVE); 0 para participante e para CLOSED. */
    clansWithoutLeader: number;
  }[];
};

export class ListSeasonsUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly clans: ClanRepository,
    private readonly members: SeasonMemberRepository,
    private readonly users: UserDirectory,
  ) {}

  async execute(input: ListSeasonsInput): Promise<ListSeasonsOutput> {
    const actorId = UniqueEntityId.restore(input.actorId);
    const actor = await this.users.findById(input.actorId);
    const isOrganizer = actor !== null && canOrganize(actor.role);
    const seasons: Season[] = isOrganizer
      ? await this.seasons.listByOrganizer(actorId)
      : await this.seasons.findManyByIds(
          (await this.members.findByUser(actorId)).map((m) => m.seasonId),
        );

    const role = isOrganizer ? 'ORGANIZER' : 'PARTICIPANT';
    const sorted = seasons.sort((a, b) => b.period.start.getTime() - a.period.start.getTime());
    return {
      items: await Promise.all(
        sorted.map(async (s) => ({
          seasonId: s.id.value,
          name: s.name.value,
          status: s.status,
          startsAt: s.period.start.toISOString(),
          endsAt: s.period.end.toISOString(),
          role,
          clansWithoutLeader:
            isOrganizer && s.status !== 'CLOSED' ? await this.countClansWithoutLeader(s) : 0,
        })),
      ),
    };
  }

  private async countClansWithoutLeader(season: Season): Promise<number> {
    const [clans, members] = await Promise.all([
      this.clans.findBySeason(season.id),
      this.members.findBySeason(season.id),
    ]);
    return clans.filter((c) => !members.some((m) => m.isWeeklyLeader && m.clanId.equals(c.id)))
      .length;
  }
}
