import { decodeJwtClaims } from './jwt';

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
export const makeToken = (claims: object) => `${b64({ alg: 'HS256' })}.${b64(claims)}.sig`;

describe('decodeJwtClaims', () => {
  it('decodes a valid token', () => {
    const t = makeToken({ sub: 'u1', role: 'ORGANIZER', exp: Math.floor(Date.now() / 1000) + 60 });
    expect(decodeJwtClaims(t)).toMatchObject({ sub: 'u1', role: 'ORGANIZER' });
  });
  it('rejects expired, malformed and unknown-role tokens', () => {
    expect(decodeJwtClaims(makeToken({ sub: 'u', role: 'PARTICIPANT', exp: 1 }))).toBeNull();
    expect(decodeJwtClaims('abc')).toBeNull();
    expect(decodeJwtClaims(undefined)).toBeNull();
    expect(decodeJwtClaims(makeToken({ sub: 'u', role: 'ROOT' }))).toBeNull();
  });
  it('accepts the ADMIN role (V1.1)', () => {
    expect(decodeJwtClaims(makeToken({ sub: 'u', role: 'ADMIN' }))).toMatchObject({ sub: 'u', role: 'ADMIN' });
  });
});
