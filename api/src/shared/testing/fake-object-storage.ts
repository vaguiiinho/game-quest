import type { ObjectStorage, PresignPutInput } from '../application/ports/object-storage.port';

/** ObjectStorage de teste: URLs deterministicas; `exists` consulta o conjunto `uploaded`. */
export class FakeObjectStorage implements ObjectStorage {
  readonly uploaded = new Set<string>();
  readonly presigned: PresignPutInput[] = [];

  presignPut(input: PresignPutInput): Promise<string> {
    this.presigned.push(input);
    return Promise.resolve(
      `https://storage.test/put/${input.key}?expires=${input.expiresInSeconds}`,
    );
  }

  presignGet(key: string, expiresInSeconds: number): Promise<string> {
    return Promise.resolve(`https://storage.test/get/${key}?expires=${expiresInSeconds}`);
  }

  exists(key: string): Promise<boolean> {
    return Promise.resolve(this.uploaded.has(key));
  }
}
