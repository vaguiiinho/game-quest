export type SeasonInfo = {
  id: string;
  organizerId: string;
  status: 'DRAFT' | 'ACTIVE' | 'CLOSED';
  latePenaltyPercent: number;
  maxBonusPercent: number;
  maxBonusXp: number | null;
};

export type MemberInfo = {
  id: string;
  userId: string;
  clanId: string;
  isWeeklyLeader: boolean;
  redCardUntil: Date | null;
};

/** Consulta ao modulo seasons (e identity) vista pelo modulo quests. */
export interface SeasonLookup {
  findSeason(seasonId: string): Promise<SeasonInfo | null>;
  findMemberByUser(seasonId: string, userId: string): Promise<MemberInfo | null>;
  /** O cla tem um membro marcado como lider semanal (R13'). */
  clanHasLeader(seasonId: string, clanId: string): Promise<boolean>;
  findClanName(clanId: string): Promise<string | null>;
  findUserName(userId: string): Promise<string | null>;
}

export const SEASON_LOOKUP = Symbol('SeasonLookup');
