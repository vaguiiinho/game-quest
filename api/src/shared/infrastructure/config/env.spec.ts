import { loadEnv, parseDurationToSeconds } from './env';

const valid = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_SECRET: 'a-sufficiently-long-secret-value-1234567',
  S3_BUCKET: 'gamequest',
  S3_ACCESS_KEY: 'k',
  S3_SECRET_KEY: 's',
  S3_ENDPOINT: 'http://localhost:9000',
};

describe('loadEnv', () => {
  it('normalizes a valid environment with defaults', () => {
    const env = loadEnv(valid);
    expect(env.apiPort).toBe(3001);
    expect(env.jwtExpiresInSeconds).toBe(28800);
    expect(env.s3.publicEndpoint).toBe('http://localhost:9000');
    expect(env.s3.forcePathStyle).toBe(true);
    expect(env.redisUrl).toBe('redis://localhost:6379');
    expect(env.nodeEnv).toBe('development');
  });

  it('aggregates all errors', () => {
    let message = '';
    try {
      loadEnv({ API_PORT: 'abc', NODE_ENV: 'x', JWT_EXPIRES_IN: 'forever' });
    } catch (error) {
      message = (error as Error).message;
    }
    for (const part of [
      'DATABASE_URL is required',
      'JWT_SECRET is required',
      'API_PORT',
      'NODE_ENV',
      'JWT_EXPIRES_IN',
    ]) {
      expect(message).toContain(part);
    }
  });

  it('rejects short secret, bad urls and weak production secret', () => {
    expect(() => loadEnv({ ...valid, JWT_SECRET: 'short' })).toThrow(/at least 16/);
    expect(() => loadEnv({ ...valid, DATABASE_URL: 'mysql://x' })).toThrow(
      /DATABASE_URL must be a valid URL/,
    );
    expect(() => loadEnv({ ...valid, DATABASE_URL: 'not a url' })).toThrow(
      /DATABASE_URL must be a valid URL/,
    );
    expect(() =>
      loadEnv({
        ...valid,
        NODE_ENV: 'production',
        JWT_SECRET: 'change-me-to-a-long-random-secret',
      }),
    ).toThrow(/strong secret/);
    expect(loadEnv({ ...valid, NODE_ENV: 'production' }).nodeEnv).toBe('production');
  });

  it('allows S3 overrides', () => {
    const env = loadEnv({
      ...valid,
      S3_PUBLIC_ENDPOINT: 'https://cdn.example.com',
      S3_FORCE_PATH_STYLE: 'false',
    });
    expect(env.s3.publicEndpoint).toBe('https://cdn.example.com');
    expect(env.s3.forcePathStyle).toBe(false);
  });
});

describe('parseDurationToSeconds', () => {
  it.each([
    ['8h', 28800],
    ['30m', 1800],
    ['45s', 45],
    ['2d', 172800],
    ['3600', 3600],
  ])('%s -> %i', (raw, expected) => {
    expect(parseDurationToSeconds(raw)).toBe(expected);
  });
  it.each(['', 'abc', '0h', '-1h'])('rejects "%s"', (raw) => {
    expect(() => parseDurationToSeconds(raw)).toThrow();
  });
});
