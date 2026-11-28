import 'server-only';
import { isRedirectError } from 'next/dist/client/components/redirect-error';

/** Leitura opcional: falha vira null, mas redirect() (ex.: 401 -> /session-expired) propaga. */
export async function orNull<T>(promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return null;
  }
}
