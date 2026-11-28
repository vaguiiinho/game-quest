'use server';
import { revalidatePath } from 'next/cache';
import type { ApproveUserResponse, ChangeUserRoleResponse, DeactivateUserResponse } from '@/lib/api/types';
import { changeRoleSchema, userIdSchema } from '@/lib/schemas';
import { apiRequest, fromApiResult, parseInput, requireAdmin, type ActionResult } from './helpers';

const USERS_PATH = '/admin/users';

export async function approveUserAction(input: unknown): Promise<ActionResult<ApproveUserResponse>> {
  const p = parseInput(userIdSchema, input);
  if (!p.ok) return p.result;
  const guard = await requireAdmin();
  if (!guard.ok) return guard.result;
  const res = fromApiResult(await apiRequest<ApproveUserResponse>(`/admin/users/${encodeURIComponent(p.data.userId)}/approve`, { method: 'POST' }));
  if (res.ok) revalidatePath(USERS_PATH);
  return res;
}

export async function deactivateUserAction(input: unknown): Promise<ActionResult<DeactivateUserResponse>> {
  const p = parseInput(userIdSchema, input);
  if (!p.ok) return p.result;
  const guard = await requireAdmin();
  if (!guard.ok) return guard.result;
  const res = fromApiResult(await apiRequest<DeactivateUserResponse>(`/admin/users/${encodeURIComponent(p.data.userId)}/deactivate`, { method: 'POST' }));
  if (res.ok) revalidatePath(USERS_PATH);
  return res;
}

export async function changeUserRoleAction(input: unknown): Promise<ActionResult<ChangeUserRoleResponse>> {
  const p = parseInput(changeRoleSchema, input);
  if (!p.ok) return p.result;
  const guard = await requireAdmin();
  if (!guard.ok) return guard.result;
  const res = fromApiResult(
    await apiRequest<ChangeUserRoleResponse>(`/admin/users/${encodeURIComponent(p.data.userId)}/role`, { method: 'PATCH', body: { role: p.data.role } }),
  );
  if (res.ok) revalidatePath(USERS_PATH);
  return res;
}
