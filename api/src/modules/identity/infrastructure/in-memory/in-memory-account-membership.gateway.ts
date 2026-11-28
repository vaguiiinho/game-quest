import type { WeekCalendar } from '../../../../shared/application/ports/week-calendar.port';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import type {
  AccountMembershipGateway,
  ClearedLeadership,
} from '../../application/ports/account-membership.gateway';

/** Gateway em memoria sobre os repositorios in-memory de seasons (testes). */
export class InMemoryAccountMembershipGateway implements AccountMembershipGateway {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly calendar: WeekCalendar,
  ) {}

  async countOpenSeasonsOrganizedBy(userId: string): Promise<number> {
    const owned = await this.seasons.listByOrganizer(UniqueEntityId.restore(userId));
    return owned.filter((s) => s.status !== 'CLOSED').length;
  }

  async countOpenMembershipsOf(userId: string): Promise<number> {
    return (await this.openMemberships(userId)).length;
  }

  async clearWeeklyLeadershipsOf(userId: string, now: Date): Promise<ClearedLeadership[]> {
    const cleared: ClearedLeadership[] = [];
    for (const { member, season } of await this.openMemberships(userId)) {
      if (!member.isWeeklyLeader) continue;
      await this.members.setWeeklyLeader(member.id, false);
      cleared.push({
        seasonId: season.id.value,
        clanId: member.clanId.value,
        weekStart: this.calendar.weekStartOf(now, season.rules.timezone),
      });
    }
    return cleared;
  }

  private async openMemberships(userId: string) {
    const memberships = await this.members.findByUser(UniqueEntityId.restore(userId));
    const seasons = await this.seasons.findManyByIds(memberships.map((m) => m.seasonId));
    return memberships.flatMap((member) => {
      const season = seasons.find((s) => s.id.equals(member.seasonId));
      return season && season.status !== 'CLOSED' ? [{ member, season }] : [];
    });
  }
}
