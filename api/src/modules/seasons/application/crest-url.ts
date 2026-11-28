import type { ObjectStorage } from '../../../shared/application/ports/object-storage.port';
import type { CrestKey } from '../domain/crest-key.vo';

export const CREST_URL_TTL_SECONDS = 600;

/** Presigned GET do brasao (bucket privado); `null` quando o cla nao tem brasao. */
export async function resolveCrestUrl(
  storage: ObjectStorage,
  crestKey: CrestKey | null,
): Promise<string | null> {
  return crestKey ? storage.presignGet(crestKey.value, CREST_URL_TTL_SECONDS) : null;
}
