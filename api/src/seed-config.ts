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
