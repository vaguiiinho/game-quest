'use server';
import { revalidatePath } from 'next/cache';
import type { ApproveResult, AvatarConfig, EvidenceUpload } from '@/lib/api/types';
import {
  adjustXpSchema, approveSchema, avatarSchema, cardSchema, evidenceRequestSchema,
  recognitionTokenSchema, rejectSchema, submitQuestSchema,
} from '@/lib/schemas';
import { apiRequest, fromApiResult, parseInput, requireSession, type ActionResult } from './helpers';

export async function requestEvidenceUploadAction(input: unknown): Promise<ActionResult<EvidenceUpload>> {
  await requireSession();
  const p = parseInput(evidenceRequestSchema, input);
  if (!p.ok) return p.result;
  const { questId, ...body } = p.data;
  return fromApiResult(await apiRequest<EvidenceUpload>(`/quests/${questId}/evidence-uploads`, { method: 'POST', body }));
}

export async function submitQuestAction(input: unknown): Promise<ActionResult<{ submissionId: string; isLate: boolean }>> {
  await requireSession();
  const p = parseInput(submitQuestSchema, input);
  if (!p.ok) return p.result;
  const { questId, seasonId, ...body } = p.data;
  const res = fromApiResult(
    await apiRequest<{ submissionId: string; isLate: boolean }>(`/quests/${questId}/submissions`, { method: 'POST', body }),
  );
  if (res.ok) {
    revalidatePath(`/s/${seasonId}`);
    revalidatePath(`/s/${seasonId}/quests/${questId}`);
  }
  return res;
}

export async function grantRecognitionTokenAction(input: unknown): Promise<ActionResult<{ amount: number }>> {
  await requireSession();
  const p = parseInput(recognitionTokenSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, ...body } = p.data;
  const res = fromApiResult(await apiRequest<{ amount: number }>(`/seasons/${seasonId}/recognition-tokens`, { method: 'POST', body }));
  if (res.ok) revalidatePath(`/s/${seasonId}`);
  return res;
}

export async function approveSubmissionAction(input: unknown): Promise<ActionResult<ApproveResult>> {
  await requireSession();
  const p = parseInput(approveSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, submissionId, ...body } = p.data;
  const res = fromApiResult(await apiRequest<ApproveResult>(`/submissions/${submissionId}/approve`, { method: 'POST', body }));
  if (res.ok || res.code === 'SUBMISSION_NOT_PENDING') revalidatePath(`/organizer/seasons/${seasonId}/arbitration`);
  return res;
}

export async function rejectSubmissionAction(input: unknown): Promise<ActionResult> {
  await requireSession();
  const p = parseInput(rejectSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, submissionId, feedback } = p.data;
  const res = fromApiResult(await apiRequest<void>(`/submissions/${submissionId}/reject`, { method: 'POST', body: { feedback } }));
  if (res.ok || res.code === 'SUBMISSION_NOT_PENDING') revalidatePath(`/organizer/seasons/${seasonId}/arbitration`);
  return res.ok ? { ok: true } : res;
}

export async function issueCardAction(input: unknown): Promise<ActionResult> {
  await requireSession();
  const p = parseInput(cardSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, ...body } = p.data;
  const res = fromApiResult(await apiRequest<void>(`/seasons/${seasonId}/cards`, { method: 'POST', body }));
  if (res.ok) {
    revalidatePath(`/organizer/seasons/${seasonId}/arbitration`);
    revalidatePath(`/organizer/seasons/${seasonId}`);
  }
  return res.ok ? { ok: true } : res;
}

export async function adjustXpAction(input: unknown): Promise<ActionResult<{ appliedAmount: number }>> {
  await requireSession();
  const p = parseInput(adjustXpSchema, input);
  if (!p.ok) return p.result;
  const { seasonId, ...body } = p.data;
  const res = fromApiResult(await apiRequest<{ appliedAmount: number }>(`/seasons/${seasonId}/xp-adjustments`, { method: 'POST', body }));
  if (res.ok) revalidatePath(`/organizer/seasons/${seasonId}/ledger`);
  return res;
}

export async function updateAvatarAction(input: unknown): Promise<ActionResult<AvatarConfig>> {
  await requireSession();
  const p = parseInput(avatarSchema, input);
  if (!p.ok) return p.result;
  const res = fromApiResult(await apiRequest<void>('/me/avatar', { method: 'PUT', body: p.data }));
  if (res.ok) revalidatePath('/avatar');
  if (!res.ok) return { ok: false, code: res.code, message: res.message, fieldErrors: res.fieldErrors };
  return { ok: true, data: p.data };
}
