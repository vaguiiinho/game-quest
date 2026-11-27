import type { PlayerRank } from '@/lib/rank';

export type Role = 'ORGANIZER' | 'PARTICIPANT';
export type SeasonStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED';
export type QuestScope = 'INDIVIDUAL_GLOBAL' | 'CLAN_COLLECTIVE';
export type QuestStatus = 'DRAFT' | 'PUBLISHED';
export type SubmissionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'VOIDED_BY_CARD';
export type CardType = 'YELLOW' | 'RED';

export type LoginResponse = { accessToken: string; expiresIn: number | string; userId: string; role: Role };
export type Me = {
  userId: string;
  name: string;
  email: string;
  role: Role;
  historicalXp: number;
  rank: PlayerRank;
  nextRankXp: number | null;
  avatarConfigJson: string;
};

export type SeasonListItem = {
  seasonId: string;
  name: string;
  status: SeasonStatus;
  startsAt: string;
  endsAt: string;
  role: Role;
};
export type SeasonRules = {
  latePenaltyPercent: number;
  maxBonusPercent: number;
  maxBonusXp: number | null;
  clanFullBonusXp: number;
  recognitionTokenXp: number;
  timezone: string;
};
export type ClanSummary = {
  clanId: string;
  name: string;
  colorHex: string;
  crestUrl: string | null;
  totalXp: number;
  memberCount: number;
  leaderUserId: string | null;
};
export type Season = {
  seasonId: string;
  name: string;
  status: SeasonStatus;
  startsAt: string;
  endsAt: string;
  rules: SeasonRules;
  role: Role;
  myClanId: string | null;
  clans: ClanSummary[];
};
export type Member = {
  memberId: string;
  userId: string;
  name: string;
  clanId: string;
  seasonXp: number;
  weeklyXp: number;
  isWeeklyLeader: boolean;
  yellowCardPending: boolean;
  redCardUntil: string | null;
  rank: PlayerRank;
};
export type PodiumEntry = { position: number; clanId: string; name: string; colorHex: string; totalXp: number };
export type Highlight = {
  badge: 'MVP' | 'SPRINTER' | 'UNSHAKEABLE' | string;
  userId: string;
  name: string;
  rank: PlayerRank;
  avatarConfigJson: string;
  value: number;
};
export type SeasonResults = { podium: PodiumEntry[]; highlights: Highlight[] };

export type QuestListItem = {
  questId: string;
  scope: QuestScope;
  title: string;
  baseXp: number;
  deadline: string;
  allowLate: boolean;
  requiresEvidence: boolean;
  status: QuestStatus;
  mySubmissionStatus: SubmissionStatus | null;
  mySubmissionId: string | null;
};
export type Quest = Omit<QuestListItem, 'mySubmissionStatus' | 'mySubmissionId'> & {
  description: string;
  maxBonusPercent?: number | null;
  maxBonusXp?: number | null;
  canSubmit: boolean;
  blockReason: 'MEMBER_SUSPENDED' | 'NOT_WEEKLY_LEADER' | 'DEADLINE_PASSED' | 'ALREADY_SUBMITTED' | null;
  mySubmissionId?: string | null;
};
export type Submission = {
  submissionId: string;
  questId: string;
  questTitle: string;
  scope: QuestScope;
  status: SubmissionStatus;
  isLate: boolean;
  text: string | null;
  evidenceUrls: string[];
  baseXpAwarded: number;
  bonusXpAwarded: number;
  bonusJustification: string | null;
  feedback: string | null;
  submittedAt: string;
  evaluatedAt: string | null;
  authorName: string;
  clanName: string;
  authorMemberId?: string | null;
};
export type PendingItem = {
  submissionId: string;
  questTitle: string;
  scope: QuestScope;
  authorName: string;
  clanName: string;
  isLate: boolean;
  submittedAt: string;
  evidenceCount: number;
  authorSuspended: boolean;
};
export type Page<T> = { items: T[]; nextCursor: string | null };
export type CardItem = {
  cardId: string;
  memberId: string;
  memberName: string;
  type: CardType;
  reason: string;
  status: 'ACTIVE' | 'CONSUMED' | 'EXPIRED';
  suspendedUntil: string | null;
  issuedAt: string;
  consumedAt: string | null;
  consumedBySubmissionId: string | null;
};
export type Leaderboard = {
  clans: { clanId: string; name: string; colorHex: string; totalXp: number; position: number }[];
  members: {
    memberId: string;
    userId: string;
    name: string;
    clanId: string;
    seasonXp: number;
    rank: PlayerRank;
    isWeeklyLeader: boolean;
    position: number;
  }[];
};
export type PlayerProgress = {
  seasonXp: number;
  weeklyXp: number;
  historicalXp: number;
  rank: PlayerRank;
  nextRank: PlayerRank | null;
  nextRankXp: number | null;
  progressPercent: number;
  isWeeklyLeader: boolean;
  tokenAvailable: boolean;
  yellowCardPending: boolean;
  redCardUntil: string | null;
  clanId: string;
  clanColorHex: string;
  memberId?: string;
};
export type LedgerItem = {
  entryId: string;
  type: string;
  amount: number;
  buckets: string[];
  reason: string;
  referenceType: string;
  referenceId: string;
  actorName: string;
  createdAt: string;
};
export type CatalogItem = {
  itemId: string;
  slot: string;
  label: string;
  requiredRank: PlayerRank;
  unlocked: boolean;
};
export type AvatarConfig = {
  body: string;
  hair: string;
  hairColor: string;
  outfit: string;
  accessories: string[];
  frame: string;
};
export type ApproveResult = {
  submissionId: string;
  status: 'APPROVED' | 'VOIDED_BY_CARD';
  baseXpAwarded: number;
  bonusXpAwarded: number;
  clanBonusAwarded: number;
  promotedTo: string | null;
};
export type EvidenceUpload = { uploadUrl: string; objectKey: string; expiresAt: string };
