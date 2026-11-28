import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  apiRequest: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT:${to}`);
  }),
  revalidatePath: vi.fn(),
  getClaims: vi.fn(),
  setSession: vi.fn(),
  clearSession: vi.fn(),
}));

vi.mock('next/navigation', () => ({ redirect: h.redirect }));
vi.mock('next/cache', () => ({ revalidatePath: h.revalidatePath }));
vi.mock('@/lib/api/client', () => ({ apiRequest: h.apiRequest }));
vi.mock('@/lib/session', () => ({
  getClaims: h.getClaims,
  setSession: h.setSession,
  clearSession: h.clearSession,
}));

import { loginAction, logoutAction, registerAction } from './auth';
import {
  adjustXpAction,
  approveSubmissionAction,
  issueCardAction,
  rejectSubmissionAction,
  submitQuestAction,
} from './gameplay';
import { fromApiResult, formToObject } from './helpers';
import { approveUserAction, changeUserRoleAction, deactivateUserAction } from './admin';
import { createSeasonAction, requestCrestUploadAction, saveClanAction, seasonLifecycleAction } from './organizer';

const uuid = '6f1c7a3e-2b4d-4c8e-9a1f-0e2d3c4b5a69';

function form(o: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(o)) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.getClaims.mockResolvedValue({ sub: 'u1', role: 'ORGANIZER' });
});

describe('helpers', () => {
  it('fromApiResult maps success, redirects on 401 and translates error codes', () => {
    expect(fromApiResult({ ok: true, status: 200, data: 1 } as never, (d: number) => d + 1)).toEqual({ ok: true, data: 2 });
    expect(() => fromApiResult({ ok: false, status: 401, code: 'UNAUTHORIZED' } as never)).toThrow('REDIRECT:/login');
    const r = fromApiResult({ ok: false, status: 403, code: 'MEMBER_SUSPENDED' } as never);
    expect(r.ok).toBe(false);
    expect(r.code).toBe('MEMBER_SUSPENDED');
    expect(r.message).toBeTruthy();
  });

  it('formToObject flattens FormData', () => {
    expect(formToObject(form({ a: '1', b: '2' }))).toEqual({ a: '1', b: '2' });
  });
});

describe('auth actions', () => {
  it('loginAction rejects invalid input without calling the API', async () => {
    const r = await loginAction(null, form({ email: 'x', password: '' }));
    expect(r.ok).toBe(false);
    expect(r.code).toBe('VALIDATION_ERROR');
    expect(r.fieldErrors).toBeDefined();
    expect(h.apiRequest).not.toHaveBeenCalled();
  });

  it('loginAction returns the API error code and does not set a session', async () => {
    h.apiRequest.mockResolvedValue({ ok: false, status: 401, code: 'INVALID_CREDENTIALS' });
    const r = await loginAction(null, form({ email: 'a@b.com', password: 'Senha123!' }));
    expect(r).toMatchObject({ ok: false, code: 'INVALID_CREDENTIALS' });
    expect(h.setSession).not.toHaveBeenCalled();
  });

  it('loginAction sets the session and always redirects to /home (role comes from /me)', async () => {
    for (const role of ['ORGANIZER', 'PARTICIPANT', 'ADMIN']) {
      h.apiRequest.mockResolvedValue({ ok: true, status: 200, data: { accessToken: 't', expiresIn: 60, role } });
      await expect(loginAction(null, form({ email: 'a@b.com', password: 'Senha123!' }))).rejects.toThrow('REDIRECT:/home');
    }
    expect(h.setSession).toHaveBeenCalledWith('t', 60);
  });

  it('loginAction surfaces pending and deactivated accounts without a session', async () => {
    h.apiRequest.mockResolvedValue({ ok: false, status: 403, code: 'ACCOUNT_PENDING_APPROVAL' });
    expect(await loginAction(null, form({ email: 'a@b.com', password: 'Senha123!' }))).toMatchObject({ ok: false, code: 'ACCOUNT_PENDING_APPROVAL' });
    h.apiRequest.mockResolvedValue({ ok: false, status: 403, code: 'ACCOUNT_DEACTIVATED' });
    expect(await loginAction(null, form({ email: 'a@b.com', password: 'Senha123!' }))).toMatchObject({ ok: false, code: 'ACCOUNT_DEACTIVATED' });
    expect(h.setSession).not.toHaveBeenCalled();
  });

  it('registerAction returns ok without logging in (account is pending)', async () => {
    h.apiRequest.mockResolvedValue({ ok: true, status: 201, data: { status: 'PENDING_APPROVAL' } });
    const r = await registerAction(null, form({ name: 'Ana', email: 'a@b.com', password: 'Senha1234' }));
    expect(r).toEqual({ ok: true });
    expect(h.apiRequest).toHaveBeenCalledTimes(1);
    expect(h.setSession).not.toHaveBeenCalled();
  });

  it('registerAction validates input and surfaces conflicts', async () => {
    expect((await registerAction(null, form({}))).code).toBe('VALIDATION_ERROR');
    expect(h.apiRequest).not.toHaveBeenCalled();
  });

  it('logoutAction clears the session and redirects', async () => {
    await expect(logoutAction()).rejects.toThrow('REDIRECT:/login');
    expect(h.clearSession).toHaveBeenCalled();
  });
});

describe('gameplay actions', () => {
  it('redirect to /login when there is no session', async () => {
    h.getClaims.mockResolvedValue(null);
    await expect(submitQuestAction({})).rejects.toThrow('REDIRECT:/login');
    expect(h.apiRequest).not.toHaveBeenCalled();
  });

  it('submitQuestAction validates and revalidates on success', async () => {
    const bad = await submitQuestAction({ questId: '', seasonId: uuid, evidenceKeys: [] });
    expect(bad).toMatchObject({ ok: false, code: 'VALIDATION_ERROR' });
    expect(h.apiRequest).not.toHaveBeenCalled();

    h.apiRequest.mockResolvedValue({ ok: true, status: 201, data: { submissionId: 's1', isLate: false } });
    const ok = await submitQuestAction({ questId: 'q1', seasonId: 's1', text: '', evidenceKeys: [] });
    expect(ok).toEqual({ ok: true, data: { submissionId: 's1', isLate: false } });
    expect(h.apiRequest).toHaveBeenCalledWith('/quests/q1/submissions', { method: 'POST', body: { evidenceKeys: [] } });
    expect(h.revalidatePath).toHaveBeenCalledTimes(2);
  });

  it('submitQuestAction propagates NOT_WEEKLY_LEADER without revalidating', async () => {
    h.apiRequest.mockResolvedValue({ ok: false, status: 403, code: 'NOT_WEEKLY_LEADER' });
    const r = await submitQuestAction({ questId: 'q1', seasonId: 's1', evidenceKeys: [] });
    expect(r).toMatchObject({ ok: false, code: 'NOT_WEEKLY_LEADER' });
    expect(h.revalidatePath).not.toHaveBeenCalled();
  });

  it('approveSubmissionAction requires a justification when a bonus is given (CA4, client side)', async () => {
    const r = await approveSubmissionAction({ seasonId: 's1', submissionId: 'x1', bonusXp: 10 });
    expect(r.ok).toBe(false);
    expect(r.fieldErrors?.bonusJustification).toBeDefined();
    expect(h.apiRequest).not.toHaveBeenCalled();
  });

  it('approveSubmissionAction sends the bonus and revalidates, including on SUBMISSION_NOT_PENDING', async () => {
    h.apiRequest.mockResolvedValue({ ok: true, status: 200, data: { status: 'APPROVED' } });
    const input = { seasonId: 's1', submissionId: 'x1', bonusXp: 10, bonusJustification: 'Superou o esperado' };
    expect((await approveSubmissionAction(input)).ok).toBe(true);
    expect(h.apiRequest.mock.calls[0]![0]).toBe('/submissions/x1/approve');
    expect(h.apiRequest.mock.calls[0]![1].body).toMatchObject({ bonusXp: 10, bonusJustification: 'Superou o esperado' });
    h.revalidatePath.mockClear();
    h.apiRequest.mockResolvedValue({ ok: false, status: 409, code: 'SUBMISSION_NOT_PENDING' });
    expect((await approveSubmissionAction(input)).code).toBe('SUBMISSION_NOT_PENDING');
    expect(h.revalidatePath).toHaveBeenCalled();
  });

  it('rejectSubmissionAction and issueCardAction validate input', async () => {
    expect((await rejectSubmissionAction({ seasonId: 's1', submissionId: 'x1', feedback: '' })).code).toBe('VALIDATION_ERROR');
    expect((await issueCardAction({ seasonId: 's1', memberId: 'm1', type: 'RED', reason: 'motivo suficiente' })).code).toBe('VALIDATION_ERROR');
    expect((await issueCardAction({ seasonId: 's1', memberId: 'm1', type: 'YELLOW', reason: 'curto' })).code).toBe('VALIDATION_ERROR');
    expect(h.apiRequest).not.toHaveBeenCalled();
  });

  it('issueCardAction posts a valid yellow card', async () => {
    h.apiRequest.mockResolvedValue({ ok: true, status: 201, data: undefined });
    const r = await issueCardAction({ seasonId: 's1', memberId: 'm1', type: 'YELLOW', reason: 'motivo suficiente' });
    expect(r).toEqual({ ok: true });
    expect(h.apiRequest.mock.calls[0]![0]).toBe('/seasons/s1/cards');
  });

  it('adjustXpAction validates before calling the API', async () => {
    expect((await adjustXpAction({})).code).toBe('VALIDATION_ERROR');
    expect(h.apiRequest).not.toHaveBeenCalled();
  });
});

describe('organizer actions', () => {
  it('createSeasonAction validates input', async () => {
    expect((await createSeasonAction({ name: '' })).code).toBe('VALIDATION_ERROR');
    expect(h.apiRequest).not.toHaveBeenCalled();
  });

  it('seasonLifecycleAction only accepts activate/close and surfaces API errors', async () => {
    expect((await seasonLifecycleAction({ seasonId: 's1', action: 'delete' })).code).toBe('VALIDATION_ERROR');
    h.apiRequest.mockResolvedValue({ ok: false, status: 409, code: 'SEASON_NEEDS_TWO_CLANS' });
    const r = await seasonLifecycleAction({ seasonId: 's1', action: 'activate' });
    expect(r).toMatchObject({ ok: false, code: 'SEASON_NEEDS_TWO_CLANS' });
    expect(h.apiRequest.mock.calls[0]![0]).toBe('/seasons/s1/activate');
  });
});

describe('admin actions', () => {
  const asAdmin = () => h.apiRequest.mockImplementation(async (path: string) => (path === '/me' ? { ok: true, status: 200, data: { role: 'ADMIN' } } : { ok: true, status: 200, data: { userId: 'u1', status: 'ACTIVE' } }));

  it('validate input before anything else', async () => {
    expect((await approveUserAction({})).code).toBe('VALIDATION_ERROR');
    expect((await changeUserRoleAction({ userId: 'u1', role: 'ADMIN' })).code).toBe('VALIDATION_ERROR');
    expect(h.apiRequest).not.toHaveBeenCalled();
  });

  it('refuse non-admins on the server without calling the mutation', async () => {
    h.apiRequest.mockResolvedValue({ ok: true, status: 200, data: { role: 'ORGANIZER' } });
    expect(await approveUserAction({ userId: 'u1' })).toMatchObject({ ok: false, code: 'FORBIDDEN_ROLE' });
    expect(h.apiRequest).toHaveBeenCalledTimes(1);
  });

  it('call the API as admin and revalidate the users page', async () => {
    asAdmin();
    expect((await approveUserAction({ userId: 'u1' })).ok).toBe(true);
    expect(h.apiRequest).toHaveBeenCalledWith('/admin/users/u1/approve', { method: 'POST' });
    expect((await deactivateUserAction({ userId: 'u1' })).ok).toBe(true);
    expect((await changeUserRoleAction({ userId: 'u1', role: 'ORGANIZER' })).ok).toBe(true);
    expect(h.apiRequest).toHaveBeenCalledWith('/admin/users/u1/role', { method: 'PATCH', body: { role: 'ORGANIZER' } });
    expect(h.revalidatePath).toHaveBeenCalledWith('/admin/users');
  });

  it('propagate domain errors', async () => {
    h.apiRequest.mockImplementation(async (path: string) => (path === '/me' ? { ok: true, status: 200, data: { role: 'ADMIN' } } : { ok: false, status: 409, code: 'USER_OWNS_OPEN_SEASONS' }));
    expect(await deactivateUserAction({ userId: 'u1' })).toMatchObject({ ok: false, code: 'USER_OWNS_OPEN_SEASONS' });
  });
});

describe('crest and clan actions', () => {
  it('requestCrestUploadAction validates type and the 2 MB limit locally', async () => {
    expect((await requestCrestUploadAction({ seasonId: 's1', contentType: 'image/gif', size: 10 })).code).toBe('VALIDATION_ERROR');
    expect((await requestCrestUploadAction({ seasonId: 's1', contentType: 'image/png', size: 2 * 1024 * 1024 + 1 })).code).toBe('VALIDATION_ERROR');
    expect(h.apiRequest).not.toHaveBeenCalled();
    h.apiRequest.mockResolvedValue({ ok: true, status: 201, data: { uploadUrl: 'u', objectKey: 'k', expiresAt: 'x' } });
    expect((await requestCrestUploadAction({ seasonId: 's1', contentType: 'image/webp', size: 100 })).ok).toBe(true);
    expect(h.apiRequest.mock.calls[0]![0]).toBe('/seasons/s1/crest-uploads');
  });

  it('saveClanAction only sends crestKey when provided (null removes)', async () => {
    h.apiRequest.mockResolvedValue({ ok: true, status: 200, data: undefined });
    await saveClanAction({ seasonId: 's1', clanId: 'c1', name: 'Fênix', colorHex: '#FF0000' });
    expect(h.apiRequest.mock.calls[0]![1].body).toEqual({ name: 'Fênix', colorHex: '#FF0000' });
    await saveClanAction({ seasonId: 's1', clanId: 'c1', name: 'Fênix', colorHex: '#FF0000', crestKey: null });
    expect(h.apiRequest.mock.calls[1]![1].body).toEqual({ name: 'Fênix', colorHex: '#FF0000', crestKey: null });
  });

  it('forwards error details (CLAN_WITHOUT_LEADER clanIds) from activation', async () => {
    h.apiRequest.mockResolvedValue({ ok: false, status: 409, code: 'CLAN_WITHOUT_LEADER', details: { clanIds: ['c1'] } });
    const r = await seasonLifecycleAction({ seasonId: 's1', action: 'activate' });
    expect(r).toMatchObject({ ok: false, code: 'CLAN_WITHOUT_LEADER', details: { clanIds: ['c1'] } });
  });
});
