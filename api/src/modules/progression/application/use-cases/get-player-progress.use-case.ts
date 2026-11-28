import { ForbiddenError, NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { UserRepository } from '../../../identity/application/ports/user.repository';
import type { ClanRepository } from '../../../seasons/application/ports/clan.repository';
import type { SeasonMemberRepository } from '../../../seasons/application/ports/season-member.repository';
import type { SeasonRepository } from '../../../seasons/application/ports/season.repository';
import type { WeeklyLeaderLogRepository } from '../ports/weekly-leader-log.repository';

export type GetPlayerProgressInput = { actorId: string; seasonId: string };
export type GetPlayerProgressOutput = {
  memberId: string;
  seasonXp: number;
  weeklyXp: number;
  historicalXp: number;
  rank: string;
  nextRank: string | null;
  nextRankXp: number | null;
  progressPercent: number;
  isWeeklyLeader: boolean;
  tokenAvailable: boolean;
  yellowCardPending: boolean;
  redCardUntil: string | null;
  clanId: string;
  clanColorHex: string;
};

export class GetPlayerProgressUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
    private readonly clans: ClanRepository,
    private readonly users: UserRepository,
    private readonly logs: WeeklyLeaderLogRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: GetPlayerProgressInput): Promise<GetPlayerProgressOutput> {
    const seasonId = UniqueEntityId.restore(input.seasonId);
    const userId = UniqueEntityId.restore(input.actorId);
    const season = await this.seasons.findById(seasonId);
    if (!season) throw new NotFoundError('SEASON_NOT_FOUND', 'Season not found');
    const member = await this.members.findByUserAndSeason(userId, seasonId);
    if (!member) throw new ForbiddenError('NOT_A_MEMBER', 'You are not a member of this season');
    const [user, clan] = await Promise.all([
      this.users.findById(userId),
      this.clans.findById(member.clanId),
    ]);
    if (!user) throw new NotFoundError('USER_NOT_FOUND', 'User not found');
    if (!clan) throw new NotFoundError('CLAN_NOT_FOUND', 'Clan not found');

    const now = this.clock.now();
    const effectiveLeader = member.isEffectiveLeader(now);
    const log = effectiveLeader ? await this.logs.findLatestByClan(seasonId, member.clanId) : null;
    return {
      memberId: member.id.value,
      seasonXp: member.seasonXp,
      weeklyXp: member.weeklyXp,
      historicalXp: user.historicalXp,
      rank: user.rank.value,
      nextRank: user.rank.next()?.value ?? null,
      nextRankXp: user.rank.nextThreshold(),
      progressPercent: user.rank.progressPercent(user.historicalXp),
      isWeeklyLeader: member.isWeeklyLeader,
      tokenAvailable:
        season.status === 'ACTIVE' &&
        effectiveLeader &&
        log !== null &&
        log.memberId?.equals(member.id) === true &&
        log.tokenAvailable,
      yellowCardPending: member.yellowCardPending,
      redCardUntil: member.isSuspended(now) ? (member.redCardUntil?.toISOString() ?? null) : null,
      clanId: clan.id.value,
      clanColorHex: clan.colorHex.value,
    };
  }
}
