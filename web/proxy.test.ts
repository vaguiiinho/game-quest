import { makeToken } from './lib/jwt.test';
import { resolveRedirect } from './proxy';

const future = Math.floor(Date.now() / 1000) + 3600;
const org = makeToken({ sub: 'o', role: 'ORGANIZER', exp: future });
const part = makeToken({ sub: 'p', role: 'PARTICIPANT', exp: future });

describe('proxy resolveRedirect', () => {
  it('sends anonymous users to /login but lets them see login/register', () => {
    expect(resolveRedirect('/seasons', undefined)).toBe('/login');
    expect(resolveRedirect('/s/1', 'garbage')).toBe('/login');
    expect(resolveRedirect('/login', undefined)).toBeNull();
    expect(resolveRedirect('/register', undefined)).toBeNull();
  });
  it('redirects authenticated users away from login by role', () => {
    expect(resolveRedirect('/login', part)).toBe('/seasons');
    expect(resolveRedirect('/', org)).toBe('/organizer/seasons');
  });
  it('blocks participants from organizer area and organizers from player area', () => {
    expect(resolveRedirect('/organizer/seasons', part)).toBe('/seasons');
    expect(resolveRedirect('/organizer/seasons', org)).toBeNull();
    expect(resolveRedirect('/s/abc', org)).toBe('/organizer/seasons');
    expect(resolveRedirect('/s/abc', part)).toBeNull();
    expect(resolveRedirect('/avatar', org)).toBeNull();
  });
});
