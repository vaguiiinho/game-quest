import { describe, expect, it, vi } from 'vitest';

vi.mock('next/headers', () => ({ cookies: vi.fn() }));

import { isSecureCookie } from './session';

describe('isSecureCookie', () => {
  it('respeita COOKIE_SECURE=true mesmo fora de producao', () => {
    expect(isSecureCookie({ COOKIE_SECURE: 'true', NODE_ENV: 'development' })).toBe(true);
  });

  it('respeita COOKIE_SECURE=false mesmo em producao', () => {
    expect(isSecureCookie({ COOKIE_SECURE: 'FALSE', NODE_ENV: 'production' })).toBe(false);
  });

  it('sem COOKIE_SECURE segue NODE_ENV', () => {
    expect(isSecureCookie({ NODE_ENV: 'production' })).toBe(true);
    expect(isSecureCookie({ NODE_ENV: 'development' })).toBe(false);
  });
});
