import { Global, Module } from '@nestjs/common';
import { APP_ENV, type AppEnv } from '../../shared/infrastructure/config/env';
import { NoopRedCardExpiryScheduler } from '../arbitration/infrastructure/noop-red-card-expiry-scheduler';
import { RED_CARD_EXPIRY_SCHEDULER } from '../arbitration/application/ports/red-card-expiry-scheduler.port';
import { SEASON_JOB_SCHEDULER } from '../seasons/application/ports/season-job-scheduler.port';
import { NoopSeasonJobScheduler } from '../seasons/infrastructure/noop-season-job-scheduler';
import { BullMqRuntime } from './infrastructure/bullmq-runtime';
import {
  BullRedCardExpiryScheduler,
  BullSeasonJobScheduler,
} from './infrastructure/bullmq-schedulers';

/**
 * Agendadores globais (`SEASON_JOB_SCHEDULER`, `RED_CARD_EXPIRY_SCHEDULER`). Com `JOBS_ENABLED=false`
 * (padrao em NODE_ENV=test) usa implementacoes no-op e nunca abre conexao com o Redis.
 */
@Global()
@Module({
  providers: [
    BullMqRuntime,
    {
      provide: SEASON_JOB_SCHEDULER,
      useFactory: (env: AppEnv, runtime: BullMqRuntime) =>
        env.jobsEnabled ? new BullSeasonJobScheduler(runtime) : new NoopSeasonJobScheduler(),
      inject: [APP_ENV, BullMqRuntime],
    },
    {
      provide: RED_CARD_EXPIRY_SCHEDULER,
      useFactory: (env: AppEnv, runtime: BullMqRuntime) =>
        env.jobsEnabled
          ? new BullRedCardExpiryScheduler(runtime)
          : new NoopRedCardExpiryScheduler(),
      inject: [APP_ENV, BullMqRuntime],
    },
  ],
  exports: [BullMqRuntime, SEASON_JOB_SCHEDULER, RED_CARD_EXPIRY_SCHEDULER],
})
export class QueueModule {}
