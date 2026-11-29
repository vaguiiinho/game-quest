import { makeToken } from './lib/jwt.test';
import { resolveRedirect } from './proxy';

const future = Math.floor(Date.now() / 1000) + 3600;
const org = makeToken({ sub: 'o', role: 'ORGANIZER', exp: future });
const part = makeToken({ sub: 'p', role: 'PARTICIPANT', exp: future });
const demo = makeToken({ sub: 'd', role: 'DEMO', exp: future });
const admin = makeToken({ sub: 'a', role: 'ADMIN', exp: future });

describe('proxy resolveRedirect (authentication only)', () => {
  it('sends anonymous users to /login but lets them see login/register', () => {
    expect(resolveRedirect('/seasons', undefined)).toBe('/login');
    expect(resolveRedirect('/s/1', 'garbage')).toBe('/login');
    expect(resolveRedirect('/login', undefined)).toBeNull();
    expect(resolveRedirect('/register', undefined)).toBeNull();
  });
  it('sends authenticated users from login/register/root to /home regardless of role', () => {
    for (const t of [part, org, admin]) {
      expect(resolveRedirect('/login', t)).toBe('/home');
      expect(resolveRedirect('/register', t)).toBe('/home');
      expect(resolveRedirect('/', t)).toBe('/home');
    }
  });
  it('accepts a DEMO cookie without sending it back to /login (no login loop)', () => {
    expect(resolveRedirect('/avatar', demo)).toBeNull();
    expect(resolveRedirect('/seasons', demo)).toBeNull();
    expect(resolveRedirect('/login', demo)).toBe('/home');
    expect(resolveRedirect('/', demo)).toBe('/home');
  });
  it('does not route by role anymore (layouts do it with getMe)', () => {
    expect(resolveRedirect('/organizer/seasons', part)).toBeNull();
    expect(resolveRedirect('/s/abc', org)).toBeNull();
    expect(resolveRedirect('/admin/users', admin)).toBeNull();
  });
  it('always lets the session-expired route through so it can clear a revoked cookie', () => {
    expect(resolveRedirect('/session-expired', part)).toBeNull();
    expect(resolveRedirect('/session-expired', undefined)).toBeNull();
  });
});
