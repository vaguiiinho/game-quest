import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Season } from '../../domain/season.entity';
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
    role: string;
  }[];
};

export class ListSeasonsUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly users: UserDirectory,
  ) {}

  async execute(input: ListSeasonsInput): Promise<ListSeasonsOutput> {
    const actorId = UniqueEntityId.restore(input.actorId);
    const actor = await this.users.findById(input.actorId);
    const isOrganizer = actor?.role === 'ORGANIZER';
    const seasons: Season[] = isOrganizer
      ? await this.seasons.listByOrganizer(actorId)
      : await this.seasons.findManyByIds(
          (await this.members.findByUser(actorId)).map((m) => m.seasonId),
        );

    const role = isOrganizer ? 'ORGANIZER' : 'PARTICIPANT';
    return {
      items: seasons
        .sort((a, b) => b.period.start.getTime() - a.period.start.getTime())
        .map((s) => ({
          seasonId: s.id.value,
          name: s.name.value,
          status: s.status,
          startsAt: s.period.start.toISOString(),
          endsAt: s.period.end.toISOString(),
          role,
        })),
    };
  }
}
