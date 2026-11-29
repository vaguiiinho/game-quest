import { resolveAdminSeedConfig, resolveDemoSeedConfig } from './seed-config';

describe('resolveAdminSeedConfig (D4)', () => {
  it('prefers SEED_ADMIN_* and is not deprecated', () => {
    expect(
      resolveAdminSeedConfig({
        SEED_ADMIN_EMAIL: 'a@x.com',
        SEED_ADMIN_PASSWORD: 'Admin12345',
        SEED_ORGANIZER_EMAIL: 'o@x.com',
      }),
    ).toEqual({ email: 'a@x.com', password: 'Admin12345', deprecated: false });
  });

  it('accepts the e-mail without password (promotion of an existing user)', () => {
    expect(resolveAdminSeedConfig({ SEED_ADMIN_EMAIL: ' a@x.com ' })).toEqual({
      email: 'a@x.com',
      password: undefined,
      deprecated: false,
    });
  });

  it('falls back to SEED_ORGANIZER_* flagged as deprecated', () => {
    expect(
      resolveAdminSeedConfig({
        SEED_ORGANIZER_EMAIL: 'o@x.com',
        SEED_ORGANIZER_PASSWORD: 'Pw123456',
      }),
    ).toEqual({ email: 'o@x.com', password: 'Pw123456', deprecated: true });
    expect(resolveAdminSeedConfig({ SEED_ORGANIZER_PASSWORD: 'Pw123456' }).email).toBe(
      'organizer@gamequest.local',
    );
  });

  it('uses defaults (no password) when nothing is set; blank values count as unset', () => {
    expect(resolveAdminSeedConfig({ SEED_ADMIN_EMAIL: '  ' })).toEqual({
      email: 'admin@gamequest.local',
      password: undefined,
      deprecated: false,
    });
  });
});

describe('resolveDemoSeedConfig (D9)', () => {
  it('throws in production without both secrets', () => {
    expect(() => resolveDemoSeedConfig({ NODE_ENV: 'production' })).toThrow();
    expect(() =>
      resolveDemoSeedConfig({ NODE_ENV: 'production', SEED_DEMO_EMAIL: 'd@x.com' }),
    ).toThrow();
    expect(() =>
      resolveDemoSeedConfig({
        NODE_ENV: 'production',
        SEED_DEMO_EMAIL: '  ',
        SEED_DEMO_PASSWORD: 'Demo12345',
      }),
    ).toThrow();
  });

  it('uses and trims the secrets in production', () => {
    expect(
      resolveDemoSeedConfig({
        NODE_ENV: 'production',
        SEED_DEMO_EMAIL: ' d@x.com ',
        SEED_DEMO_PASSWORD: ' Secret123 ',
      }),
    ).toEqual({ email: 'd@x.com', password: 'Secret123' });
  });

  it('falls back to dev defaults outside production', () => {
    expect(resolveDemoSeedConfig({})).toEqual({
      email: 'demo@gamequest.local',
      password: 'Demo12345',
    });
    expect(resolveDemoSeedConfig({ NODE_ENV: 'test', SEED_DEMO_EMAIL: 'd@x.com' })).toEqual({
      email: 'd@x.com',
      password: 'Demo12345',
    });
  });
});
