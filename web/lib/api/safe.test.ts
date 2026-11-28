import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import { redirect } from 'next/navigation';
import { orNull } from './safe';

describe('orNull', () => {
  it('devolve o valor', async () => {
    await expect(orNull(Promise.resolve(1))).resolves.toBe(1);
  });
  it('troca erro comum por null', async () => {
    await expect(orNull(Promise.reject(new Error('x')))).resolves.toBeNull();
  });
  it('propaga redirect()', async () => {
    const p = (async () => redirect('/session-expired'))();
    await expect(orNull(p)).rejects.toMatchObject({ digest: expect.stringContaining('NEXT_REDIRECT') });
  });
});
