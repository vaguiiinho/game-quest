import { Inject, Injectable, OnApplicationShutdown } from '@nestjs/common';
import { Queue, type ConnectionOptions } from 'bullmq';
import { APP_ENV, type AppEnv } from '../../../shared/infrastructure/config/env';
import { redisConnectionFromUrl } from './redis-connection';

export const WEEKLY_ROLLOVER_QUEUE = 'weekly-rollover';
export const RED_CARD_EXPIRY_QUEUE = 'red-card-expiry';

/** Dono das filas BullMQ do processo (criadas sob demanda) e da conexao Redis. */
@Injectable()
export class BullMqRuntime implements OnApplicationShutdown {
  private readonly queues = new Map<string, Queue>();

  constructor(@Inject(APP_ENV) private readonly env: AppEnv) {}

  get connection(): ConnectionOptions {
    return redisConnectionFromUrl(this.env.redisUrl);
  }

  queue(name: string): Queue {
    let queue = this.queues.get(name);
    if (!queue) {
      queue = new Queue(name, { connection: this.connection });
      this.queues.set(name, queue);
    }
    return queue;
  }

  async onApplicationShutdown(): Promise<void> {
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
    this.queues.clear();
  }
}
