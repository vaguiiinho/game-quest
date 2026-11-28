import { decodeCursor, encodeCursor } from './cursor';
import { notifySafely } from './notify-safely';

describe('keyset cursor', () => {
  it('round-trips and treats empty as no cursor', () => {
    const at = new Date('2026-03-10T12:00:00.123Z');
    const id = 'f47ac10b-58cc-4372-a567-0e02b2c3d479';
    expect(decodeCursor(encodeCursor(at, id))).toEqual({ at, id });
    expect(decodeCursor(undefined)).toBeUndefined();
    expect(decodeCursor('')).toBeUndefined();
  });

  it('rejects malformed cursors', () => {
    for (const bad of [
      'garbage',
      Buffer.from('2026-03-10|nope').toString('base64url'),
      Buffer.from('x|f47ac10b-58cc-4372-a567-0e02b2c3d479').toString('base64url'),
    ]) {
      expect(() => decodeCursor(bad)).toThrow(expect.objectContaining({ code: 'INVALID_CURSOR' }));
    }
  });
});

describe('notifySafely', () => {
  it('runs the task and swallows failures', async () => {
    const task = jest.fn(() => Promise.resolve());
    await notifySafely(task);
    expect(task).toHaveBeenCalledTimes(1);
    await expect(
      notifySafely(() => Promise.reject(new Error('socket down'))),
    ).resolves.toBeUndefined();
  });
});
