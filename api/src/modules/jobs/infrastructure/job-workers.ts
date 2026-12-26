import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { Worker } from 'bullmq';
import { APP_ENV, type AppEnv } from '../../../shared/infrastructure/config/env';
import { ExpireRedCardUseCase } from '../../arbitration/application/use-cases/expire-red-card.use-case';
import { RolloverWeekUseCase } from '../../progression/application/use-cases/rollover-week.use-case';
import {
  SEASON_JOB_SCHEDULER,
  type SeasonJobScheduler,
} from '../../seasons/application/ports/season-job-scheduler.port';
import { BullMqRuntime, RED_CARD_EXPIRY_QUEUE, WEEKLY_ROLLOVER_QUEUE } from './bullmq-runtime';
import { handleWeeklyRollover } from './weekly-rollover.handler';

/** Workers BullMQ no processo da API (V1). Nenhuma regra depende so do job (checagem lazy). */
@Injectable()
export class JobWorkers implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(JobWorkers.name);
  private readonly workers: Worker[] = [];

  constructor(
    @Inject(APP_ENV) private readonly env: AppEnv,
    private readonly runtime: BullMqRuntime,
    private readonly rollover: RolloverWeekUseCase,
    private readonly expire: ExpireRedCardUseCase,
    @Inject(SEASON_JOB_SCHEDULER) private readonly scheduler: SeasonJobScheduler,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.env.jobsEnabled) return;
    this.register(WEEKLY_ROLLOVER_QUEUE, async (data) => {
      await handleWeeklyRollover(this.rollover, this.scheduler, String(data.seasonId));
    });
    this.register(RED_CARD_EXPIRY_QUEUE, async (data) => {
      await this.expire.execute({ cardId: String(data.cardId) });
    });
  }

  async onApplicationShutdown(): Promise<void> {
    await Promise.all(this.workers.map((worker) => worker.close()));
    this.workers.length = 0;
  }

  private register(queue: string, handle: (data: Record<string, unknown>) => Promise<void>): void {
    const worker = new Worker(queue, (job) => handle(job.data as Record<string, unknown>), {
      connection: this.runtime.connection,
    });
    worker.on('failed', (job, error) =>
      this.logger.error(`${queue} job ${job?.id ?? '?'} failed: ${error.message}`),
    );
    worker.on('error', (error) => this.logger.error(`${queue} worker error: ${error.message}`));
    this.workers.push(worker);
  }
}
