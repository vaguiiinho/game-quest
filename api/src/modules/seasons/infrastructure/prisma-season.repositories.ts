import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import type {
  Clan as ClanRow,
  Season as SeasonRow,
  SeasonMember as MemberRow,
} from '../../../generated/prisma/client';
import { ConflictError } from '../../../shared/domain/errors/domain-error';
import { DateRange } from '../../../shared/domain/value-objects/date-range.vo';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import { PrismaTransactionHost } from '../../../shared/infrastructure/prisma/prisma-transaction-host';
import type { ClanRepository } from '../application/ports/clan.repository';
import type { SeasonMemberRepository } from '../application/ports/season-member.repository';
import type { SeasonResultRepository } from '../application/ports/season-result.repository';
import type { SeasonRepository } from '../application/ports/season.repository';
import { ClanName } from '../domain/clan-name.vo';
import { Clan } from '../domain/clan.entity';
import { ColorHex } from '../domain/color-hex.vo';
import { CrestKey } from '../domain/crest-key.vo';
import type { Highlight, PodiumEntry, SeasonResultSnapshot } from '../domain/season-highlights';
import { SeasonMember } from '../domain/season-member.entity';
import { SeasonName } from '../domain/season-name.vo';
import { SeasonRules } from '../domain/season-rules.vo';
import { Season } from '../domain/season.entity';

const uuid = (value: string): UniqueEntityId => UniqueEntityId.restore(value);

export function toSeasonDomain(row: SeasonRow): Season {
  return Season.restore(uuid(row.id), {
    organizerId: uuid(row.organizerId),
    name: SeasonName.create(row.name),
    period: DateRange.create(row.startsAt, row.endsAt),
    rules: SeasonRules.create({
      latePenaltyPercent: row.latePenaltyPercent,
      maxBonusPercent: row.maxBonusPercent,
      maxBonusXp: row.maxBonusXp,
      clanFullBonusXp: row.clanFullBonusXp,
      recognitionTokenXp: row.recognitionTokenXp,
      timezone: row.timezone,
    }),
    status: row.status,
    activatedAt: row.activatedAt,
    closedAt: row.closedAt,
    createdAt: row.createdAt,
  });
}

export function toClanDomain(row: ClanRow): Clan {
  return Clan.restore(uuid(row.id), {
    seasonId: uuid(row.seasonId),
    name: ClanName.create(row.name),
    colorHex: ColorHex.create(row.colorHex),
    crestKey: row.crestKey ? CrestKey.restore(row.crestKey) : null,
    totalXp: row.totalXp,
  });
}

export function toMemberDomain(row: MemberRow): SeasonMember {
  return SeasonMember.restore(uuid(row.id), {
    seasonId: uuid(row.seasonId),
    userId: uuid(row.userId),
    clanId: uuid(row.clanId),
    seasonXp: row.seasonXp,
    weeklyXp: row.weeklyXp,
    isWeeklyLeader: row.isWeeklyLeader,
    yellowCardPending: row.yellowCardPending,
    redCardUntil: row.redCardUntil,
    joinedAt: row.joinedAt,
  });
}

@Injectable()
export class PrismaSeasonRepository implements SeasonRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async findById(id: UniqueEntityId): Promise<Season | null> {
    const row = await this.host.client.season.findUnique({ where: { id: id.value } });
    return row ? toSeasonDomain(row) : null;
  }

  async findByIdForUpdate(id: UniqueEntityId): Promise<Season | null> {
    await this.host.client
      .$queryRaw`SELECT id FROM seasons WHERE id = ${id.value}::uuid FOR UPDATE`;
    return this.findById(id);
  }

  async findByIdForShare(id: UniqueEntityId): Promise<Season | null> {
    await this.host.client.$queryRaw`SELECT id FROM seasons WHERE id = ${id.value}::uuid FOR SHARE`;
    return this.findById(id);
  }

  async findManyByIds(ids: UniqueEntityId[]): Promise<Season[]> {
    const rows = await this.host.client.season.findMany({
      where: { id: { in: ids.map((i) => i.value) } },
    });
    return rows.map(toSeasonDomain);
  }

  async listByOrganizer(organizerId: UniqueEntityId): Promise<Season[]> {
    const rows = await this.host.client.season.findMany({
      where: { organizerId: organizerId.value },
    });
    return rows.map(toSeasonDomain);
  }

  async save(season: Season): Promise<void> {
    const rules = season.rules.toPrimitives();
    const data = {
      name: season.name.value,
      startsAt: season.period.start,
      endsAt: season.period.end,
      status: season.status,
      activatedAt: season.activatedAt,
      closedAt: season.closedAt,
      ...rules,
    };
    await this.host.client.season.upsert({
      where: { id: season.id.value },
      create: {
        id: season.id.value,
        organizerId: season.organizerId.value,
        createdAt: season.createdAt,
        ...data,
      },
      update: data,
    });
  }
}

@Injectable()
export class PrismaClanRepository implements ClanRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async findById(id: UniqueEntityId): Promise<Clan | null> {
    const row = await this.host.client.clan.findUnique({ where: { id: id.value } });
    return row ? toClanDomain(row) : null;
  }

  async findByIdForUpdate(id: UniqueEntityId): Promise<Clan | null> {
    await this.host.client.$queryRaw`SELECT id FROM clans WHERE id = ${id.value}::uuid FOR UPDATE`;
    return this.findById(id);
  }

  async findBySeason(seasonId: UniqueEntityId): Promise<Clan[]> {
    const rows = await this.host.client.clan.findMany({
      where: { seasonId: seasonId.value },
      orderBy: { name: 'asc' },
    });
    return rows.map(toClanDomain);
  }

  async save(clan: Clan): Promise<void> {
    const data = {
      name: clan.name.value,
      colorHex: clan.colorHex.value,
      crestKey: clan.crestKey?.value ?? null,
    };
    try {
      // totalXp NAO e escrito aqui (apenas UPDATE atomico com clamp na parte B)
      await this.host.client.clan.upsert({
        where: { id: clan.id.value },
        create: { id: clan.id.value, seasonId: clan.seasonId.value, ...data },
        update: data,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError(
          'CLAN_NAME_TAKEN',
          'A clan with this name already exists in the season',
        );
      }
      throw error;
    }
  }
}

@Injectable()
export class PrismaSeasonMemberRepository implements SeasonMemberRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async findById(id: UniqueEntityId): Promise<SeasonMember | null> {
    const row = await this.host.client.seasonMember.findUnique({ where: { id: id.value } });
    return row ? toMemberDomain(row) : null;
  }

  async findByIdForUpdate(id: UniqueEntityId): Promise<SeasonMember | null> {
    await this.host.client
      .$queryRaw`SELECT id FROM season_members WHERE id = ${id.value}::uuid FOR UPDATE`;
    return this.findById(id);
  }

  async findByUserAndSeason(
    userId: UniqueEntityId,
    seasonId: UniqueEntityId,
  ): Promise<SeasonMember | null> {
    const row = await this.host.client.seasonMember.findUnique({
      where: { seasonId_userId: { seasonId: seasonId.value, userId: userId.value } },
    });
    return row ? toMemberDomain(row) : null;
  }

  async findBySeason(seasonId: UniqueEntityId): Promise<SeasonMember[]> {
    const rows = await this.host.client.seasonMember.findMany({
      where: { seasonId: seasonId.value },
      orderBy: { joinedAt: 'asc' },
    });
    return rows.map(toMemberDomain);
  }

  async findByUser(userId: UniqueEntityId): Promise<SeasonMember[]> {
    const rows = await this.host.client.seasonMember.findMany({ where: { userId: userId.value } });
    return rows.map(toMemberDomain);
  }

  async add(member: SeasonMember): Promise<void> {
    try {
      await this.host.client.seasonMember.create({
        data: {
          id: member.id.value,
          seasonId: member.seasonId.value,
          userId: member.userId.value,
          clanId: member.clanId.value,
          joinedAt: member.joinedAt,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('ALREADY_ENROLLED', 'User is already enrolled in this season');
      }
      throw error;
    }
  }

  async save(member: SeasonMember): Promise<void> {
    // seasonXp/weeklyXp NAO sao escritos aqui (UPDATE atomico com clamp na parte B)
    await this.host.client.seasonMember.update({
      where: { id: member.id.value },
      data: {
        clanId: member.clanId.value,
        isWeeklyLeader: member.isWeeklyLeader,
        yellowCardPending: member.yellowCardPending,
        redCardUntil: member.redCardUntil,
      },
    });
  }

  async setWeeklyLeader(id: UniqueEntityId, isLeader: boolean): Promise<void> {
    await this.host.client.seasonMember.update({
      where: { id: id.value },
      data: { isWeeklyLeader: isLeader },
    });
  }

  async remove(id: UniqueEntityId): Promise<void> {
    await this.host.client.seasonMember.delete({ where: { id: id.value } });
  }
}

@Injectable()
export class PrismaSeasonResultRepository implements SeasonResultRepository {
  constructor(private readonly host: PrismaTransactionHost) {}

  async save(result: SeasonResultSnapshot): Promise<void> {
    const data = {
      podium: result.podium as unknown as Prisma.InputJsonValue,
      highlights: result.highlights as unknown as Prisma.InputJsonValue,
    };
    await this.host.client.seasonResult.upsert({
      where: { seasonId: result.seasonId },
      create: { seasonId: result.seasonId, createdAt: result.createdAt, ...data },
      update: data,
    });
  }

  async findBySeason(seasonId: UniqueEntityId): Promise<SeasonResultSnapshot | null> {
    const row = await this.host.client.seasonResult.findUnique({
      where: { seasonId: seasonId.value },
    });
    if (!row) return null;
    return {
      seasonId: row.seasonId,
      podium: row.podium as unknown as PodiumEntry[],
      highlights: row.highlights as unknown as Highlight[],
      createdAt: row.createdAt,
    };
  }
}
