import type { UnitOfWork } from '../application/ports/unit-of-work.port';

/** UnitOfWork de teste unitario: executa `work` sem transacao e conta as chamadas. */
export class PassthroughUnitOfWork implements UnitOfWork {
  calls = 0;

  async run<T>(work: () => Promise<T>): Promise<T> {
    this.calls += 1;
    return work();
  }
}
