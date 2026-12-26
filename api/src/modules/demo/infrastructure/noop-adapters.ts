import type { ObjectStorage } from '../../../shared/application/ports/object-storage.port';
import type { RealtimeNotifier } from '../../../shared/application/ports/realtime-notifier.port';

/** O sandbox nao envia evidencia nem brasao; o reset roda sem S3. */
export class NoopObjectStorage implements ObjectStorage {
  presignPut(): Promise<string> {
    return Promise.reject(new Error('Uploads are not available while seeding the demo sandbox'));
  }
  presignGet(): Promise<string> {
    return Promise.reject(new Error('Uploads are not available while seeding the demo sandbox'));
  }
  exists(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** Ninguem esta conectado ao sandbox recem-criado; o reset roda sem socket/Redis. */
export class NoopRealtimeNotifier implements RealtimeNotifier {
  leaderboardUpdated(): Promise<void> {
    return Promise.resolve();
  }
  xpAwarded(): Promise<void> {
    return Promise.resolve();
  }
  rankPromoted(): Promise<void> {
    return Promise.resolve();
  }
  cardIssued(): Promise<void> {
    return Promise.resolve();
  }
  cardExpired(): Promise<void> {
    return Promise.resolve();
  }
  leaderChanged(): Promise<void> {
    return Promise.resolve();
  }
  accountDeactivated(): Promise<void> {
    return Promise.resolve();
  }
}
