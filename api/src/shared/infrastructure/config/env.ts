/** Configuracao tipada e validada a partir de variaveis de ambiente (fail-fast no boot). */
export type AppEnv = {
  nodeEnv: 'development' | 'test' | 'production';
  apiPort: number;
  databaseUrl: string;
  redisUrl: string;
  jwtSecret: string;
  jwtExpiresInSeconds: number;
  corsOrigin: string;
  /** Cookie httpOnly com o JWT, lido no handshake do Socket.IO (ADR 0003). */
  authCookieName: string;
  /** Workers/filas BullMQ (weekly-rollover, red-card-expiry). Desligado por padrao em NODE_ENV=test. */
  jobsEnabled: boolean;
  s3: {
    region: string;
    bucket: string;
    accessKey: string;
    secretKey: string;
    endpoint: string;
    publicEndpoint: string;
    forcePathStyle: boolean;
  };
};

export const APP_ENV = Symbol('AppEnv');

type Source = Record<string, string | undefined>;

const PLACEHOLDER_SECRET = 'change-me-to-a-long-random-secret';

/** Converte "8h", "30m", "45s", "2d" ou segundos ("3600") para segundos. */
export function parseDurationToSeconds(raw: string): number {
  const match = /^(\d+)\s*([smhd])?$/.exec(raw.trim());
  if (!match) throw new Error(`invalid duration "${raw}" (use e.g. 8h, 30m, 3600)`);
  const value = Number(match[1]);
  const unit = { s: 1, m: 60, h: 3600, d: 86400 }[match[2] ?? 's'] as number;
  const seconds = value * unit;
  if (seconds <= 0) throw new Error(`duration must be positive: "${raw}"`);
  return seconds;
}

/** Valida e normaliza o ambiente; agrega todos os erros numa unica excecao. */
export function loadEnv(source: Source): AppEnv {
  const errors: string[] = [];
  const required = (key: string): string => {
    const value = source[key]?.trim();
    if (!value) {
      errors.push(`${key} is required`);
      return '';
    }
    return value;
  };
  const optional = (key: string, fallback: string): string => source[key]?.trim() || fallback;
  const url = (key: string, value: string, protocols: string[]): string => {
    if (!value) return value;
    try {
      if (!protocols.includes(new URL(value).protocol)) throw new Error('protocol');
    } catch {
      errors.push(`${key} must be a valid URL (${protocols.join(' or ')})`);
    }
    return value;
  };

  const nodeEnvRaw = optional('NODE_ENV', 'development');
  if (!['development', 'test', 'production'].includes(nodeEnvRaw)) {
    errors.push('NODE_ENV must be development, test or production');
  }
  const nodeEnv = nodeEnvRaw as AppEnv['nodeEnv'];

  const apiPort = Number(optional('API_PORT', '3001'));
  if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535)
    errors.push('API_PORT must be a valid port');

  const jwtSecret = required('JWT_SECRET');
  if (jwtSecret && jwtSecret.length < 16)
    errors.push('JWT_SECRET must have at least 16 characters');
  if (nodeEnv === 'production' && (jwtSecret === PLACEHOLDER_SECRET || jwtSecret.length < 32)) {
    errors.push(
      'JWT_SECRET must be a strong secret (>= 32 chars, not the placeholder) in production',
    );
  }

  let jwtExpiresInSeconds = 8 * 3600;
  try {
    jwtExpiresInSeconds = parseDurationToSeconds(optional('JWT_EXPIRES_IN', '8h'));
  } catch (error) {
    errors.push(`JWT_EXPIRES_IN: ${(error as Error).message}`);
  }

  const endpoint = url('S3_ENDPOINT', required('S3_ENDPOINT'), ['http:', 'https:']);
  const env: AppEnv = {
    nodeEnv,
    apiPort,
    databaseUrl: url('DATABASE_URL', required('DATABASE_URL'), ['postgresql:', 'postgres:']),
    redisUrl: url('REDIS_URL', optional('REDIS_URL', 'redis://localhost:6379'), [
      'redis:',
      'rediss:',
    ]),
    jwtSecret,
    jwtExpiresInSeconds,
    corsOrigin: optional('CORS_ORIGIN', 'http://localhost:3000'),
    authCookieName: optional('AUTH_COOKIE_NAME', 'gq_token'),
    jobsEnabled: optional('JOBS_ENABLED', nodeEnv === 'test' ? 'false' : 'true') === 'true',
    s3: {
      region: optional('S3_REGION', 'us-east-1'),
      bucket: required('S3_BUCKET'),
      accessKey: required('S3_ACCESS_KEY'),
      secretKey: required('S3_SECRET_KEY'),
      endpoint,
      publicEndpoint: url('S3_PUBLIC_ENDPOINT', optional('S3_PUBLIC_ENDPOINT', endpoint), [
        'http:',
        'https:',
      ]),
      forcePathStyle: optional('S3_FORCE_PATH_STYLE', 'true') === 'true',
    },
  };

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n - ${errors.join('\n - ')}`);
  }
  return env;
}
