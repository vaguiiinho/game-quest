export type AdminSeedConfig = {
  email: string;
  password: string | undefined;
  /** `true` quando veio de `SEED_ORGANIZER_*` (fallback depreciado por 1 release, D4). */
  deprecated: boolean;
};

/**
 * Resolve as credenciais do admin do seed: `SEED_ADMIN_*` tem prioridade; sem elas, cai em
 * `SEED_ORGANIZER_*` (mesmo comportamento + aviso). A senha e opcional: se o e-mail ja existe
 * (promocao do organizer de producao) o `bootstrap-admin` nao a usa.
 */
export function resolveAdminSeedConfig(env: Record<string, string | undefined>): AdminSeedConfig {
  const pick = (value: string | undefined): string | undefined => value?.trim() || undefined;
  const adminEmail = pick(env.SEED_ADMIN_EMAIL);
  const adminPassword = pick(env.SEED_ADMIN_PASSWORD);
  if (adminEmail || adminPassword) {
    return {
      email: adminEmail ?? 'admin@gamequest.local',
      password: adminPassword,
      deprecated: false,
    };
  }
  const legacyEmail = pick(env.SEED_ORGANIZER_EMAIL);
  const legacyPassword = pick(env.SEED_ORGANIZER_PASSWORD);
  if (legacyEmail || legacyPassword) {
    return {
      email: legacyEmail ?? 'organizer@gamequest.local',
      password: legacyPassword,
      deprecated: true,
    };
  }
  return { email: 'admin@gamequest.local', password: undefined, deprecated: false };
}

export type DemoSeedConfig = { email: string; password: string };

const DEMO_DEV_DEFAULTS: DemoSeedConfig = { email: 'demo@gamequest.local', password: 'Demo12345' };

/**
 * Credenciais da conta demo (V1.4, D9). Em `NODE_ENV=production` `SEED_DEMO_EMAIL` e
 * `SEED_DEMO_PASSWORD` sao obrigatorias (apos trim); fora dela usa os defaults de dev.
 */
export function resolveDemoSeedConfig(env: Record<string, string | undefined>): DemoSeedConfig {
  const email = env.SEED_DEMO_EMAIL?.trim() || undefined;
  const password = env.SEED_DEMO_PASSWORD?.trim() || undefined;
  if (env.NODE_ENV === 'production') {
    if (!email || !password) {
      throw new Error('SEED_DEMO_EMAIL and SEED_DEMO_PASSWORD are required in production');
    }
    return { email, password };
  }
  return {
    email: email ?? DEMO_DEV_DEFAULTS.email,
    password: password ?? DEMO_DEV_DEFAULTS.password,
  };
}
