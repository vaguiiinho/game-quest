import 'server-only';
import { redirect } from 'next/navigation';
import type { Me } from '@/lib/api/types';
import { isAdmin } from '@/lib/roles';
import type { z } from 'zod';
import { apiRequest, type ApiResult } from '@/lib/api/client';
import { redirectUnauthorized } from '@/lib/api/unauthorized';
import { messageForCode } from '@/lib/errors/messages';
import { toFieldErrors, type FieldErrors } from '@/lib/schemas';
import { getClaims } from '@/lib/session';

export type ActionResult<T = void> = {
  ok: boolean;
  data?: T;
  fieldErrors?: FieldErrors;
  code?: string;
  message?: string;
  /** `details` do erro da API (ex.: `{ clanIds }` em CLAN_WITHOUT_LEADER). */
  details?: unknown;
};

export function fail(code: string, fieldErrors?: FieldErrors, details?: unknown): ActionResult<never> {
  return { ok: false, code, message: messageForCode(code), fieldErrors, ...(details !== undefined ? { details } : {}) };
}

export function fromApiResult<T, R = T>(res: ApiResult<T>, map?: (d: T) => R): ActionResult<R> {
  if (res.ok) return { ok: true, data: (map ? map(res.data) : (res.data as unknown as R)) };
  if (res.status === 401) redirectUnauthorized(res.code);
  return fail(res.code, undefined, res.details);
}

/** Valida com zod; devolve dados ou ActionResult de erro com fieldErrors. */
export function parseInput<S extends z.ZodType>(
  schema: S,
  input: unknown,
): { ok: true; data: z.output<S> } | { ok: false; result: ActionResult<never> } {
  const parsed = schema.safeParse(input);
  if (parsed.success) return { ok: true, data: parsed.data };
  return { ok: false, result: fail('VALIDATION_ERROR', toFieldErrors(parsed.error)) };
}

/** Defesa em profundidade: a API autoriza, mas bloqueia cedo quem não tem sessão. */
export async function requireSession(): Promise<{ ok: true } | { ok: false; result: ActionResult<never> }> {
  const claims = await getClaims();
  if (!claims) redirect('/login');
  return { ok: true };
}

/** Defesa em profundidade para ações de admin; a API continua sendo a autoridade (ADR 0003). */
export async function requireAdmin(): Promise<{ ok: true } | { ok: false; result: ActionResult<never> }> {
  await requireSession();
  const me = await apiRequest<Me>('/me');
  if (!me.ok) {
    if (me.status === 401) redirectUnauthorized(me.code);
    return { ok: false, result: fail(me.code) };
  }
  if (!isAdmin(me.data.role)) return { ok: false, result: fail('FORBIDDEN_ROLE') };
  return { ok: true };
}

export function formToObject(fd: FormData): Record<string, FormDataEntryValue> {
  const out: Record<string, FormDataEntryValue> = {};
  for (const [k, v] of fd.entries()) out[k] = v;
  return out;
}

export { apiRequest };
