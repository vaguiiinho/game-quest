import { Inject, Injectable } from '@nestjs/common';
import {
  WEEK_CALENDAR,
  type WeekCalendar,
} from '../../../shared/application/ports/week-calendar.port';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import type {
  AccountMembershipGateway,
  ClearedLeadership,
} from '../application/ports/account-membership.gateway';

const OPEN = ['DRAFT', 'ACTIVE'] as const;

/** Prisma: roda no client transacional corrente (ADR 0001) -- dentro do UoW do use case. */
@Injectable()
export class PrismaAccountMembershipGateway implements AccountMembershipGateway {
  constructor(
    private readonly host: PrismaTransactionHost,
    @Inject(WEEK_CALENDAR) private readonly calendar: WeekCalendar,
  ) {}

  countOpenSeasonsOrganizedBy(userId: string): Promise<number> {
    return this.host.client.season.count({
      where: { organizerId: userId, status: { in: [...OPEN] } },
    });
  }

  countOpenMembershipsOf(userId: string): Promise<number> {
    return this.host.client.seasonMember.count({
      where: { userId, season: { status: { in: [...OPEN] } } },
    });
  }

  async clearWeeklyLeadershipsOf(userId: string, now: Date): Promise<ClearedLeadership[]> {
    const leaders = await this.host.client.seasonMember.findMany({
      where: { userId, isWeeklyLeader: true, season: { status: { in: [...OPEN] } } },
      select: { id: true, clanId: true, seasonId: true, season: { select: { timezone: true } } },
    });
    if (leaders.length === 0) return [];
    await this.host.client.seasonMember.updateMany({
      where: { id: { in: leaders.map((l) => l.id) } },
      data: { isWeeklyLeader: false },
    });
    return leaders.map((l) => ({
      seasonId: l.seasonId,
      clanId: l.clanId,
      weekStart: this.calendar.weekStartOf(now, l.season.timezone),
    }));
  }
}
