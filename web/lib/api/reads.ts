import 'server-only';
import { cache } from 'react';
import { apiGet, apiGetOrNull } from './client';
import type {
  CardItem, ListUsersQuery, ListUsersResponse, CatalogItem, LedgerItem, Leaderboard, Me, Member, Page, PendingItem, PlayerProgress,
  Quest, QuestListItem, QuestScope, Season, SeasonListItem, SeasonResults, Submission,
} from './types';

/** `cache` deduplica a chamada dentro do mesmo request (layouts + páginas). */
export const getMe = cache(() => apiGet<Me>('/me'));
export const listSeasons = async () => (await apiGet<{ items: SeasonListItem[] }>('/seasons')).items;
export const getSeason = (id: string) => apiGet<Season>(`/seasons/${id}`);
export const listMembers = async (seasonId: string, clanId?: string) =>
  (await apiGet<{ items: Member[] }>(`/seasons/${seasonId}/members`, { clanId })).items;
export const getSeasonResults = (seasonId: string) => apiGetOrNull<SeasonResults>(`/seasons/${seasonId}/results`);
export const listQuests = async (seasonId: string, scope?: QuestScope) =>
  (await apiGet<{ items: QuestListItem[] }>(`/seasons/${seasonId}/quests`, { scope })).items;
export const getQuest = (questId: string) => apiGetOrNull<Quest>(`/quests/${questId}`);
export const getSubmission = (id: string) => apiGetOrNull<Submission>(`/submissions/${id}`);
export const listPending = (seasonId: string, scope?: QuestScope, cursor?: string) =>
  apiGet<Page<PendingItem>>(`/seasons/${seasonId}/submissions/pending`, { scope, cursor });
export const listCards = async (seasonId: string, memberId?: string) =>
  (await apiGet<{ items: CardItem[] }>(`/seasons/${seasonId}/cards`, { memberId })).items;
export const getLeaderboard = (seasonId: string) => apiGet<Leaderboard>(`/seasons/${seasonId}/leaderboard`);
export const getProgress = (seasonId: string) => apiGetOrNull<PlayerProgress>(`/seasons/${seasonId}/me/progress`);
export const getLedger = (seasonId: string, q: { cursor?: string; memberId?: string; clanId?: string }) =>
  apiGet<Page<LedgerItem>>(`/seasons/${seasonId}/ledger`, q);
export const getAvatarCatalog = async () => (await apiGet<{ items: CatalogItem[] }>('/avatars/catalog')).items;
export const listUsers = (q: ListUsersQuery) => apiGet<ListUsersResponse>('/admin/users', { ...q });
