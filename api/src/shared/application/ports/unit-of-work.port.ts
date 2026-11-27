/**
 * Fronteira transacional (ADR 0001). Tudo que roda dentro de `work` compartilha
 * a mesma transacao; repositorios obtem o client transacional via contexto (ALS),
 * sem receber parametros extras. Chamadas aninhadas reutilizam a transacao externa.
 *
 * Efeitos externos (RealtimeNotifier, filas) devem ser disparados APOS `run` resolver.
 */
export interface UnitOfWork {
  run<T>(work: () => Promise<T>): Promise<T>;
}

export const UNIT_OF_WORK = Symbol('UnitOfWork');
