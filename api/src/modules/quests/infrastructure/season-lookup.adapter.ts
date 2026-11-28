import { Inject, Injectable } from '@nestjs/common';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import {
  USER_REPOSITORY,
  type UserRepository,
} from '../../identity/application/ports/user.repository';
import {
  CLAN_REPOSITORY,
  type ClanRepository,
} from '../../seasons/application/ports/clan.repository';
import {
  SEASON_MEMBER_REPOSITORY,
  type SeasonMemberRepository,
} from '../../seasons/application/ports/season-member.repository';
import {
  SEASON_REPOSITORY,
  type SeasonRepository,
} from '../../seasons/application/ports/season.repository';
import type { MemberInfo, SeasonInfo, SeasonLookup } from '../application/ports/season-lookup.port';

/** Adapta repositorios de seasons/identity para a porta `SeasonLookup` (quests). */
@Injectable()
export class SeasonsSeasonLookup implements SeasonLookup {
  constructor(
    @Inject(SEASON_REPOSITORY) private readonly seasons: SeasonRepository,
    @Inject(SEASON_MEMBER_REPOSITORY) private readonly members: SeasonMemberRepository,
    @Inject(CLAN_REPOSITORY) private readonly clans: ClanRepository,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async findSeason(seasonId: string): Promise<SeasonInfo | null> {
    const season = await this.seasons.findById(UniqueEntityId.restore(seasonId));
    if (!season) return null;
    return {
      id: season.id.value,
      organizerId: season.organizerId.value,
      status: season.status,
      latePenaltyPercent: season.rules.latePenaltyPercent.value,
      maxBonusPercent: season.rules.maxBonusPercent.value,
      maxBonusXp: season.rules.maxBonusXp?.value ?? null,
    };
  }

  async findMemberByUser(seasonId: string, userId: string): Promise<MemberInfo | null> {
    const member = await this.members.findByUserAndSeason(
      UniqueEntityId.restore(userId),
      UniqueEntityId.restore(seasonId),
    );
    if (!member) return null;
    return {
      id: member.id.value,
      userId: member.userId.value,
      clanId: member.clanId.value,
      isWeeklyLeader: member.isWeeklyLeader,
      redCardUntil: member.redCardUntil,
    };
  }

  async clanHasLeader(seasonId: string, clanId: string): Promise<boolean> {
    const members = await this.members.findBySeason(UniqueEntityId.restore(seasonId));
    return members.some((m) => m.isWeeklyLeader && m.clanId.value === clanId);
  }

  async findClanName(clanId: string): Promise<string | null> {
    return (await this.clans.findById(UniqueEntityId.restore(clanId)))?.name.value ?? null;
  }

  async findUserName(userId: string): Promise<string | null> {
    return (await this.users.findById(UniqueEntityId.restore(userId)))?.name.value ?? null;
  }
}
