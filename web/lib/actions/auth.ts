'use server';
import { redirect } from 'next/navigation';
import { apiRequest } from '@/lib/api/client';
import type { LoginResponse, RegisterResponse } from '@/lib/api/types';
import { loginSchema, registerSchema } from '@/lib/schemas';
import { clearSession, setSession } from '@/lib/session';
import { fail, formToObject, parseInput, type ActionResult } from './helpers';

export async function loginAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseInput(loginSchema, formToObject(formData));
  if (!parsed.ok) return parsed.result;
  const res = await apiRequest<LoginResponse>('/auth/login', { method: 'POST', body: parsed.data, auth: false });
  if (!res.ok) return fail(res.code);
  await setSession(res.data.accessToken, res.data.expiresIn);
  // O papel real vem de /me (o claim do JWT pode estar desatualizado): `/home` decide o destino.
  redirect('/home');
}

export async function registerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseInput(registerSchema, formToObject(formData));
  if (!parsed.ok) return parsed.result;
  const res = await apiRequest<RegisterResponse>('/auth/register', { method: 'POST', body: parsed.data, auth: false });
  if (!res.ok) return fail(res.code);
  // V1.1: sem login automático; a conta nasce pendente de aprovação (R22).
  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect('/login');
}
