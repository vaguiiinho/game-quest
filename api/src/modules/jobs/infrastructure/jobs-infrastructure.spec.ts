import type { Queue } from 'bullmq';
import { loadEnv } from '../../../shared/infrastructure/config/env';
import type { BullMqRuntime } from './bullmq-runtime';
import {
  BullRedCardExpiryScheduler,
  BullSeasonJobScheduler,
  WEEKLY_ROLLOVER_CRON,
  expiryJobId,
  rolloverSchedulerId,
} from './bullmq-schedulers';
import { redisConnectionFromUrl } from './redis-connection';

function fakeRuntime() {
  const calls: { queue: string; method: string; args: unknown[] }[] = [];
  const runtime = {
    queue: (name: string) =>
      new Proxy(
        {},
        {
          get:
            (_t, method: string) =>
            (...args: unknown[]) => {
              calls.push({ queue: name, method, args });
              return Promise.resolve();
            },
        },
      ) as unknown as Queue,
  } as unknown as BullMqRuntime;
  return { runtime, calls };
}

describe('BullSeasonJobScheduler', () => {
  it('upserts a weekly repeatable per season in the season time zone and removes it on close', async () => {
    const { runtime, calls } = fakeRuntime();
    const scheduler = new BullSeasonJobScheduler(runtime);
    await scheduler.scheduleWeeklyRollover('s1', 'America/Sao_Paulo');
    await scheduler.cancelWeeklyRollover('s1');
    expect(calls).toEqual([
      {
        queue: 'weekly-rollover',
        method: 'upsertJobScheduler',
        args: [
          'season-s1',
          { pattern: WEEKLY_ROLLOVER_CRON, tz: 'America/Sao_Paulo' },
          { name: 'weekly-rollover', data: { seasonId: 's1' } },
        ],
      },
      { queue: 'weekly-rollover', method: 'removeJobScheduler', args: ['season-s1'] },
    ]);
    expect(WEEKLY_ROLLOVER_CRON).toBe('0 0 * * 1');
    expect(rolloverSchedulerId('x')).toBe('season-x');
  });
});

describe('BullRedCardExpiryScheduler', () => {
  it('adds a delayed job keyed by the card id, with a non-negative delay', async () => {
    const { runtime, calls } = fakeRuntime();
    const scheduler = new BullRedCardExpiryScheduler(runtime);
    const until = new Date(Date.now() + 60_000);
    await scheduler.scheduleExpiry('card1', until);
    await scheduler.scheduleExpiry('card2', new Date(Date.now() - 5_000));
    const [first, second] = calls.map(
      (c) => c.args as [string, unknown, { jobId: string; delay: number }],
    );
    expect(calls[0]).toMatchObject({ queue: 'red-card-expiry', method: 'add' });
    expect(first![0]).toBe('expire-red-card');
    expect(first![1]).toEqual({ cardId: 'card1' });
    expect(first![2].jobId).toBe(expiryJobId('card1'));
    expect(first![2].jobId).not.toContain(':');
    expect(first![2].delay).toBeGreaterThan(55_000);
    expect(second![2].delay).toBe(0);
  });
});

describe('redisConnectionFromUrl', () => {
  it('maps redis URLs to connection options', () => {
    expect(redisConnectionFromUrl('redis://redis:6379')).toMatchObject({
      host: 'redis',
      port: 6379,
      maxRetriesPerRequest: null,
      tls: undefined,
      db: undefined,
    });
    expect(redisConnectionFromUrl('rediss://user:p%40ss@cache.example.com:6380/2')).toMatchObject({
      host: 'cache.example.com',
      port: 6380,
      username: 'user',
      password: 'p@ss',
      db: 2,
      tls: {},
    });
    expect(redisConnectionFromUrl('redis://localhost')).toMatchObject({ port: 6379 });
  });
});

describe('env: realtime/jobs settings', () => {
  const base = {
    DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
    JWT_SECRET: 'a-secret-with-more-than-sixteen-chars',
    S3_BUCKET: 'b',
    S3_ACCESS_KEY: 'k',
    S3_SECRET_KEY: 's',
    S3_ENDPOINT: 'http://localhost:9000',
  };

  it('enables jobs by default except in test, and reads the cookie name', () => {
    expect(loadEnv({ ...base }).jobsEnabled).toBe(true);
    expect(loadEnv({ ...base, NODE_ENV: 'test' }).jobsEnabled).toBe(false);
    expect(loadEnv({ ...base, NODE_ENV: 'test', JOBS_ENABLED: 'true' }).jobsEnabled).toBe(true);
    expect(loadEnv({ ...base, JOBS_ENABLED: 'false' }).jobsEnabled).toBe(false);
    expect(loadEnv({ ...base }).authCookieName).toBe('gq_token');
    expect(loadEnv({ ...base, AUTH_COOKIE_NAME: 'x' }).authCookieName).toBe('x');
  });
});
