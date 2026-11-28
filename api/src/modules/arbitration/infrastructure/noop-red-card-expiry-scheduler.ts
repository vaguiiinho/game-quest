import type { RedCardExpiryScheduler } from '../application/ports/red-card-expiry-scheduler.port';

/** Usado com `JOBS_ENABLED=false`: a expiracao segue valendo pela checagem lazy (R11). */
export class NoopRedCardExpiryScheduler implements RedCardExpiryScheduler {
  scheduleExpiry(): Promise<void> {
    return Promise.resolve();
  }
}
