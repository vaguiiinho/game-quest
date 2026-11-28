'use server';
import { revalidatePath } from 'next/cache';
import type { CrestUploadResponse } from '@/lib/api/types';
import { assignLeaderSchema, clanSchema, crestUploadSchema, enrollSchema, questSchema, seasonSchema } from '@/lib/schemas';
import { z } from 'zod';
import { apiRequest, fail, fromApiResult, parseInput, requireSession, type ActionResult } from './helpers';

const orgPath = (seasonId: string, tab = '') => `/organizer/seasons/${seasonId}${tab}`;

function seasonBody(d: z.output<typeof seasonSchema>) {
  return {
    name: d.name,
    startsAt: d.startsAt,
    endsAt: d.endsAt,
    latePenaltyPercent: d.latePenaltyPercent,
    maxBonusPercent: d.maxBonusPercent,
    maxBonusXp: d.maxBonusXp,
    clanFullBonusXp: d.clanFullBonusXp,
    recognitionTokenXp: d.recognitionTokenXp,
    timezone: d.timezone,
  };
}

export async function createSeasonAction(input: unknown): Promise<ActionResult<{ seasonId: string }>> {
  await requireSession();
  const p = parseInput(seasonSchema, input);
  if (!p.ok) return p.result;
  const res = fromApiResult(await apiRequest<{ seasonId: string }>('/seasons', { method: 'POST', body: seasonBody(p.data) }));
  if (res.ok) revalidatePath('/organizer/seasons');
  return res;
}

export async function updateSeasonAction(seasonId: string, input: unknown): Promise<ActionResult> {
  await requireSession();
  const p = parseInput(seasonSchema, input);
  if (!p.ok) return p.result;
  const res = fromApiResult(await apiRequest<void>(`/seasons/${seasonId}`, { method: 'PATCH', body: seasonBody(p.data) }));
  if (res.ok) revalidatePath(orgPath(seasonId));
  return res.ok ? { ok: true } : res;
}

const lifecycleSchema = z.object({ seasonId: z.string().min(1), action: z.enum(['activate', 'close']) });
export async function seasonLifecycleAction(input: unknown): Promise<ActionResult> {
  await requireSession();
  const p = parseInput(lifecycleSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, action } = p.data;
  const res = fromApiResult(await apiRequest<void>(`/seasons/${seasonId}/${action}`, { method: 'POST' }));
  if (res.ok) revalidatePath(orgPath(seasonId), 'layout');
  return res.ok ? { ok: true } : res;
}

export async function saveClanAction(input: unknown): Promise<ActionResult> {
  await requireSession();
  const p = parseInput(clanSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, clanId, name, colorHex, crestKey } = p.data;
  // `crestKey` ausente = não mexe no brasão; `null` remove (R27).
  const body = { name, colorHex, ...(crestKey !== undefined ? { crestKey } : {}) };
  const res = clanId
    ? fromApiResult(await apiRequest<void>(`/clans/${clanId}`, { method: 'PATCH', body }))
    : fromApiResult(await apiRequest<void>(`/seasons/${seasonId}/clans`, { method: 'POST', body }));
  if (res.ok) revalidatePath(orgPath(seasonId));
  return res.ok ? { ok: true } : res;
}

export async function requestCrestUploadAction(input: unknown): Promise<ActionResult<CrestUploadResponse>> {
  await requireSession();
  const p = parseInput(crestUploadSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, ...body } = p.data;
  return fromApiResult(await apiRequest<CrestUploadResponse>(`/seasons/${seasonId}/crest-uploads`, { method: 'POST', body }));
}

export async function enrollMemberAction(input: unknown): Promise<ActionResult> {
  await requireSession();
  const p = parseInput(enrollSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, ...body } = p.data;
  const res = fromApiResult(await apiRequest<void>(`/seasons/${seasonId}/members`, { method: 'POST', body }));
  if (res.ok) revalidatePath(orgPath(seasonId));
  return res.ok ? { ok: true } : res;
}

export async function removeMemberAction(seasonId: string, memberId: string): Promise<ActionResult> {
  await requireSession();
  if (!seasonId || !memberId) return fail('VALIDATION_ERROR');
  const res = fromApiResult(await apiRequest<void>(`/members/${memberId}`, { method: 'DELETE' }));
  if (res.ok) revalidatePath(orgPath(seasonId));
  return res.ok ? { ok: true } : res;
}

export async function assignLeaderAction(input: unknown): Promise<ActionResult> {
  await requireSession();
  const p = parseInput(assignLeaderSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, clanId, memberId } = p.data;
  const res = fromApiResult(await apiRequest<void>(`/seasons/${seasonId}/clans/${clanId}/leader`, { method: 'POST', body: { memberId } }));
  if (res.ok) revalidatePath(orgPath(seasonId));
  return res.ok ? { ok: true } : res;
}

export async function saveQuestAction(input: unknown): Promise<ActionResult> {
  await requireSession();
  const p = parseInput(questSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, questId, ...body } = p.data;
  const res = questId
    ? fromApiResult(await apiRequest<void>(`/quests/${questId}`, { method: 'PATCH', body }))
    : fromApiResult(await apiRequest<void>(`/seasons/${seasonId}/quests`, { method: 'POST', body }));
  if (res.ok) revalidatePath(orgPath(seasonId, '/quests'));
  return res.ok ? { ok: true } : res;
}

export async function publishQuestAction(seasonId: string, questId: string): Promise<ActionResult> {
  await requireSession();
  if (!seasonId || !questId) return fail('VALIDATION_ERROR');
  const res = fromApiResult(await apiRequest<void>(`/quests/${questId}/publish`, { method: 'POST' }));
  if (res.ok) revalidatePath(orgPath(seasonId, '/quests'));
  return res.ok ? { ok: true } : res;
}
