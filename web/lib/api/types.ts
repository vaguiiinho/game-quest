import type { PlayerRank } from '@/lib/rank';

/** Papel global (V1.1, ADR 0008). `ADMIN` satisfaz `ORGANIZER`; use `canOrganize` para checar. */
export type UserRole = 'ADMIN' | 'ORGANIZER' | 'PARTICIPANT' | 'DEMO';
/** Papel resolvido numa temporada (`GET /seasons`, `GET /seasons/:id`). Nunca `ADMIN`. */
export type SeasonRole = 'ORGANIZER' | 'PARTICIPANT';
/** Status da conta (V1.1, ADR 0007). Só `ACTIVE` usa a API. */
export type AccountStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'DEACTIVATED';
export type SeasonStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED';
export type QuestScope = 'INDIVIDUAL_GLOBAL' | 'CLAN_COLLECTIVE';
export type QuestStatus = 'DRAFT' | 'PUBLISHED';
export type SubmissionStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'VOIDED_BY_CARD';
export type CardType = 'YELLOW' | 'RED';

export type LoginResponse = { accessToken: string; expiresIn: number | string; userId: string; role: UserRole };
/** `POST /auth/register` (V1.1: sem login automático; conta nasce pendente). */
export type RegisterResponse = { userId: string; name: string; email: string; role: 'PARTICIPANT'; status: AccountStatus };
export type Me = {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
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
  role: SeasonRole;
  /** Clãs sem líder vigente (DRAFT/ACTIVE); sempre 0 para participante e para CLOSED. */
  clansWithoutLeader: number;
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
  leaderMemberId: string | null;
  leaderName: string | null;
};
export type Season = {
  seasonId: string;
  name: string;
  status: SeasonStatus;
  startsAt: string;
  endsAt: string;
  rules: SeasonRules;
  role: SeasonRole;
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
export type PodiumEntry = {
  position: number;
  clanId: string;
  name: string;
  colorHex: string;
  totalXp: number;
  /** Presigned GET do brasão atual do clã (o snapshot do pódio não muda). */
  crestUrl: string | null;
};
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
/** Ordem de avaliação (submission-policy): ... MEMBER_SUSPENDED, CLAN_WITHOUT_LEADER, NOT_WEEKLY_LEADER ... */
export type QuestBlockReason =
  | 'MEMBER_SUSPENDED'
  | 'CLAN_WITHOUT_LEADER'
  | 'NOT_WEEKLY_LEADER'
  | 'DEADLINE_PASSED'
  | 'ALREADY_SUBMITTED';
export type Quest = Omit<QuestListItem, 'mySubmissionStatus' | 'mySubmissionId'> & {
  description: string;
  maxBonusPercent?: number | null;
  maxBonusXp?: number | null;
  canSubmit: boolean;
  blockReason: QuestBlockReason | null;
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
  clans: {
    clanId: string;
    name: string;
    colorHex: string;
    crestUrl: string | null;
    memberCount: number;
    totalXp: number;
    position: number;
  }[];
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
  /** V1.1 (R28). Ausente em configs antigas => default `face-01`. Sempre presente na resposta normalizada da API. */
  face?: string;
  /** V1.1 (R28). Opcionais: ausente ou `null` = nenhum item. */
  marking?: string | null;
  headwear?: string | null;
  cape?: string | null;
  /** V1.3. `#RRGGBB` ou id raro `ec-*`. Ausente => `#5B3A1A`. */
  eyeColor?: string;
  /** V1.3. `'clan'`, `#RRGGBB` ou id raro `cc-*`. Ausente => `'clan'`. */
  clothColor?: string;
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

// ---------------------------------------------------------------------------
// V1.1 — contas, papéis, brasão (spec docs/specs/v1.1-game-feel-e-contas.md §6/§7). Contrato T0.
// ---------------------------------------------------------------------------

/** Item de `GET /admin/users`. Datas em ISO 8601. */
export type AdminUserItem = {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: string;
  statusChangedAt: string | null;
};
/** `GET /admin/users?status&role&q&cursor&limit` (ordem `createdAt desc`; limit ≤ 50, default 20). */
export type ListUsersResponse = Page<AdminUserItem> & {
  counts: { pending: number; active: number; deactivated: number };
};
export type ListUsersQuery = {
  status?: AccountStatus;
  role?: UserRole;
  q?: string;
  cursor?: string;
  limit?: number;
};
/** `POST /admin/users/:userId/approve`. */
export type ApproveUserResponse = { userId: string; status: AccountStatus };
/** `POST /admin/users/:userId/deactivate`. */
export type DeactivateUserResponse = { userId: string; status: AccountStatus; leadershipsCleared: number };
/** Papéis atribuíveis pelo admin (`ADMIN` só via seed => 422 `INVALID_ROLE`). */
export type AssignableRole = 'ORGANIZER' | 'PARTICIPANT';
/** `PATCH /admin/users/:userId/role` body e resposta. */
export type ChangeUserRoleRequest = { role: AssignableRole };
export type ChangeUserRoleResponse = { userId: string; role: AssignableRole };

/** `POST /seasons/:seasonId/crest-uploads` (R27: png/jpeg/webp, ≤ 2 MB, PUT presigned de 5 min). */
export type CrestContentType = 'image/png' | 'image/jpeg' | 'image/webp';
export const CREST_MAX_BYTES = 2 * 1024 * 1024;
export type CrestUploadRequest = { contentType: CrestContentType; size: number };
export type CrestUploadResponse = { uploadUrl: string; objectKey: string; expiresAt: string };

/** `409 CLAN_WITHOUT_LEADER` em `POST /seasons/:id/activate` traz `details.clanIds`. */
export type ClanWithoutLeaderDetails = { clanIds: string[] };

/** Socket: emitido em `user:{id}` antes do disconnect forçado. */
export type AccountDeactivatedEvent = { userId: string };

/** Códigos de erro novos da V1.1 (HTTP pela categoria do DomainError). `messages.ts` deve cobrir todos (F2). */
export const V1_1_ERROR_CODES = [
  'ACCOUNT_PENDING_APPROVAL', // 403 login
  'ACCOUNT_DEACTIVATED', // 403 login
  'ACCOUNT_INACTIVE', // 401 qualquer rota autenticada
  'INVALID_ACCOUNT_STATUS', // 409
  'CANNOT_CHANGE_OWN_ACCOUNT', // 403
  'CANNOT_MODIFY_ADMIN', // 403
  'USER_OWNS_OPEN_SEASONS', // 409
  'USER_HAS_OPEN_MEMBERSHIPS', // 409
  'ROLE_UNCHANGED', // 409
  'INVALID_ROLE', // 422
  'USER_NOT_ACTIVE', // 422 enroll-member / assign-weekly-leader
  'CLAN_WITHOUT_LEADER', // 409 activate-season; 403 submit-clan-quest
  'INVALID_CREST_TYPE', // 422
  'CREST_TOO_LARGE', // 422
  'CREST_NOT_UPLOADED', // 422
] as const;
export type V1_1ErrorCode = (typeof V1_1_ERROR_CODES)[number];

/** Códigos novos da V1.4 (conta demo, ADR 0009). `messages.ts` deve cobrir todos. */
export const V1_4_ERROR_CODES = [
  'DEMO_ACCOUNT_RESTRICTED', // 403 rota fora da allowlist; socket connect_error / season:join
  'CANNOT_MODIFY_DEMO', // 403 admin approve/deactivate/change-role
  'USER_IS_DEMO', // 422 enroll-member
] as const;
export type V1_4ErrorCode = (typeof V1_4_ERROR_CODES)[number];

/** Códigos novos da V1.5 (demo organizador, ADR 0010). `messages.ts` deve cobrir todos. */
export const V1_5_ERROR_CODES = [
  'DEMO_SEASON_LIMIT', // 409 create-season
  'EMAIL_DOMAIN_RESERVED', // 422 register
  'RATE_LIMITED', // 429 (código derivado no client): login/register e escritas da conta demo
] as const;
export type V1_5ErrorCode = (typeof V1_5_ERROR_CODES)[number];
