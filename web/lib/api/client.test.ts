import { beforeEach, vi } from 'vitest';

const cookieStore = { get: vi.fn() };
const headerStore = { get: vi.fn() };
vi.mock('next/headers', () => ({ cookies: async () => cookieStore, headers: async () => headerStore }));
const redirect = vi.fn((url: string) => {
  void url;
  throw new Error('NEXT_REDIRECT');
});
vi.mock('next/navigation', () => ({ redirect: (u: string) => redirect(u) }));

import { ApiError, apiGet, apiRequest } from './client';

const fetchMock = vi.fn();
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  fetchMock.mockReset();
  redirect.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  cookieStore.get.mockReturnValue({ value: 'tok123' });
  headerStore.get.mockReturnValue(null);
});

describe('apiRequest', () => {
  it('sends Bearer from the gq_token cookie and parses JSON', async () => {
    fetchMock.mockResolvedValue(json(200, { ok: 1 }));
    const res = await apiRequest('/me', { query: { a: 1, b: undefined } });
    expect(res).toEqual({ ok: true, data: { ok: 1 } });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain('/me?a=1');
    expect(init.headers.Authorization).toBe('Bearer tok123');
  });

  it('does not send Bearer when auth=false', async () => {
    fetchMock.mockResolvedValue(json(200, {}));
    await apiRequest('/auth/login', { method: 'POST', body: { a: 1 }, auth: false });
    expect(fetchMock.mock.calls[0]![1].headers.Authorization).toBeUndefined();
    expect(fetchMock.mock.calls[0]![1].headers['Content-Type']).toBe('application/json');
  });

  it('forwards the client IP (x-real-ip, else first x-forwarded-for) as X-Forwarded-For', async () => {
    fetchMock.mockResolvedValue(json(200, {}));
    headerStore.get.mockImplementation((n: string) => (n === 'x-real-ip' ? '203.0.113.7' : '1.1.1.1'));
    await apiRequest('/auth/login', { method: 'POST', body: {}, auth: false });
    expect(fetchMock.mock.calls[0]![1].headers['X-Forwarded-For']).toBe('203.0.113.7');
    headerStore.get.mockImplementation((n: string) => (n === 'x-forwarded-for' ? '198.51.100.2, 10.0.0.1' : null));
    await apiRequest('/auth/login', { method: 'POST', body: {}, auth: false });
    expect(fetchMock.mock.calls[1]![1].headers['X-Forwarded-For']).toBe('198.51.100.2');
    headerStore.get.mockReturnValue(null);
    await apiRequest('/auth/login', { method: 'POST', body: {}, auth: false });
    expect(fetchMock.mock.calls[2]![1].headers['X-Forwarded-For']).toBeUndefined();
  });

  it('maps domain error codes to pt-BR messages', async () => {
    fetchMock.mockResolvedValue(json(403, { code: 'MEMBER_SUSPENDED', message: 'x' }));
    expect(await apiRequest('/x')).toEqual({ ok: false, status: 403, code: 'MEMBER_SUSPENDED', message: 'Você está suspenso e não pode enviar.' });
  });

  it('returns NETWORK_ERROR when fetch throws', async () => {
    fetchMock.mockRejectedValue(new Error('down'));
    expect(await apiRequest('/x')).toMatchObject({ ok: false, code: 'NETWORK_ERROR' });
  });
});

describe('apiGet', () => {
  it('redirects to /login on 401', async () => {
    fetchMock.mockResolvedValue(json(401, { code: 'UNAUTHORIZED' }));
    await expect(apiGet('/me')).rejects.toThrow('NEXT_REDIRECT');
    expect(redirect).toHaveBeenCalledWith('/login');
  });
  it('throws ApiError with the code otherwise', async () => {
    fetchMock.mockResolvedValue(json(404, { code: 'SEASON_NOT_FOUND' }));
    await expect(apiGet('/seasons/1')).rejects.toMatchObject({ name: 'ApiError', code: 'SEASON_NOT_FOUND' });
    expect(new ApiError(404, 'SEASON_NOT_FOUND').message).toBe('Temporada não encontrada.');
  });
});
