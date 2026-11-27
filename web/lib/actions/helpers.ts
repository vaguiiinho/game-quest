import 'server-only';
import { redirect } from 'next/navigation';
import type { z } from 'zod';
import { apiRequest, type ApiResult } from '@/lib/api/client';
import { messageForCode } from '@/lib/errors/messages';
import { toFieldErrors, type FieldErrors } from '@/lib/schemas';
import { getClaims } from '@/lib/session';

export type ActionResult<T = void> = {
  ok: boolean;
  data?: T;
  fieldErrors?: FieldErrors;
  code?: string;
  message?: string;
};

export function fail(code: string, fieldErrors?: FieldErrors): ActionResult<never> {
  return { ok: false, code, message: messageForCode(code), fieldErrors };
}

export function fromApiResult<T, R = T>(res: ApiResult<T>, map?: (d: T) => R): ActionResult<R> {
  if (res.ok) return { ok: true, data: (map ? map(res.data) : (res.data as unknown as R)) };
  if (res.status === 401) redirect('/login');
  return fail(res.code);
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

export function formToObject(fd: FormData): Record<string, FormDataEntryValue> {
  const out: Record<string, FormDataEntryValue> = {};
  for (const [k, v] of fd.entries()) out[k] = v;
  return out;
}

export { apiRequest };
