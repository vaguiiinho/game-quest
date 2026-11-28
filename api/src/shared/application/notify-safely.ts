/**
 * Dispara um efeito externo (RealtimeNotifier, filas) APOS o commit. Falhas nunca revertem o
 * negocio (ADR 0001): a implementacao da porta e responsavel por logar.
 */
export async function notifySafely(task: () => Promise<void>): Promise<void> {
  try {
    await task();
  } catch {
    // ignorado de proposito; ver doc acima
  }
}
