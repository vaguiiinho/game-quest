import 'server-only';
import { unstable_rethrow } from 'next/navigation';

/** Leitura opcional: falha vira null, mas redirect() (ex.: 401 -> /session-expired) propaga. */
export async function orNull<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}
