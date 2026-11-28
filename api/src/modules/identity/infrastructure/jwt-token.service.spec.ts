import jwt from 'jsonwebtoken';
import { JwtTokenService } from './jwt-token.service';

describe('JwtTokenService', () => {
  const service = new JwtTokenService('a-long-enough-secret-for-tests', 3600);
  const userId = '0b6c3c5e-6f0a-4a8e-9d3b-5b1d3a2f9c11';

  it('round-trips subject and role', () => {
    const { accessToken, expiresIn } = service.issue({ userId, role: 'ORGANIZER' });
    expect(expiresIn).toBe(3600);
    expect(service.verify(accessToken)).toEqual({ userId, role: 'ORGANIZER' });
  });

  it('accepts ADMIN in the claim (A1)', () => {
    const { accessToken } = service.issue({ userId, role: 'ADMIN' });
    expect(service.verify(accessToken)).toEqual({ userId, role: 'ADMIN' });
  });

  it('rejects tampered, foreign-secret, expired and malformed-claim tokens', () => {
    const { accessToken } = service.issue({ userId, role: 'PARTICIPANT' });
    expect(service.verify(`${accessToken}x`)).toBeNull();
    expect(new JwtTokenService('another-secret-another-secret', 60).verify(accessToken)).toBeNull();
    expect(service.verify('nope')).toBeNull();
    const expired = jwt.sign({ role: 'PARTICIPANT' }, 'a-long-enough-secret-for-tests', {
      subject: userId,
      expiresIn: -10,
    });
    expect(service.verify(expired)).toBeNull();
    const badRole = jwt.sign({ role: 'ROOT' }, 'a-long-enough-secret-for-tests', {
      subject: userId,
    });
    expect(service.verify(badRole)).toBeNull();
    const noSub = jwt.sign({ role: 'PARTICIPANT' }, 'a-long-enough-secret-for-tests');
    expect(service.verify(noSub)).toBeNull();
  });

  it('rejects alg none', () => {
    const none = jwt.sign({ role: 'ORGANIZER' }, '', { algorithm: 'none', subject: userId });
    expect(service.verify(none)).toBeNull();
  });
});
