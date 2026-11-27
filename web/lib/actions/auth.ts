'use server';
import { redirect } from 'next/navigation';
import { apiRequest } from '@/lib/api/client';
import type { LoginResponse } from '@/lib/api/types';
import { loginSchema, registerSchema } from '@/lib/schemas';
import { clearSession, setSession } from '@/lib/session';
import { fail, formToObject, parseInput, type ActionResult } from './helpers';

export async function loginAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseInput(loginSchema, formToObject(formData));
  if (!parsed.ok) return parsed.result;
  const res = await apiRequest<LoginResponse>('/auth/login', { method: 'POST', body: parsed.data, auth: false });
  if (!res.ok) return fail(res.code);
  await setSession(res.data.accessToken, res.data.expiresIn);
  redirect(res.data.role === 'ORGANIZER' ? '/organizer/seasons' : '/seasons');
}

export async function registerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseInput(registerSchema, formToObject(formData));
  if (!parsed.ok) return parsed.result;
  const res = await apiRequest('/auth/register', { method: 'POST', body: parsed.data, auth: false });
  if (!res.ok) return fail(res.code);
  const login = await apiRequest<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { email: parsed.data.email, password: parsed.data.password },
    auth: false,
  });
  if (!login.ok) redirect('/login');
  await setSession(login.data.accessToken, login.data.expiresIn);
  redirect('/seasons');
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect('/login');
}
