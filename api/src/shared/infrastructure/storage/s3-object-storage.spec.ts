import { S3ObjectStorage } from './s3-object-storage';

describe('S3ObjectStorage (presign offline)', () => {
  const storage = new S3ObjectStorage({
    region: 'us-east-1',
    bucket: 'gamequest',
    accessKey: 'k',
    secretKey: 's',
    endpoint: 'http://minio:9000',
    publicEndpoint: 'http://localhost:9000',
    forcePathStyle: true,
  });

  it('presigns PUT on the public endpoint with fixed content-type and length', async () => {
    const url = new URL(
      await storage.presignPut({
        key: 'seasons/a/b.png',
        contentType: 'image/png',
        size: 1234,
        expiresInSeconds: 300,
      }),
    );
    expect(url.origin).toBe('http://localhost:9000');
    expect(url.pathname).toBe('/gamequest/seasons/a/b.png');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    const signed = url.searchParams.get('X-Amz-SignedHeaders') ?? '';
    expect(signed).toContain('content-type');
    expect(signed).toContain('content-length');
  });

  it('presigns GET', async () => {
    const url = new URL(await storage.presignGet('seasons/a/b.png', 600));
    expect(url.origin).toBe('http://localhost:9000');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('600');
  });
});
