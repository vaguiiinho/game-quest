export type PresignPutInput = {
  key: string;
  contentType: string;
  size: number;
  expiresInSeconds: number;
};

/**
 * Armazenamento de objetos (S3/MinIO). Bucket privado: escrita e leitura somente via URL pre-assinada.
 * Compartilhado por quests (evidencias) e seasons (brasoes).
 */
export interface ObjectStorage {
  /** PUT pre-assinado com `Content-Type` e `Content-Length` fixados. */
  presignPut(input: PresignPutInput): Promise<string>;
  presignGet(key: string, expiresInSeconds: number): Promise<string>;
  /** HEAD no objeto. */
  exists(key: string): Promise<boolean>;
}

export const OBJECT_STORAGE = Symbol('ObjectStorage');
