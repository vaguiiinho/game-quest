import jwt from 'jsonwebtoken';
import type { UserRole } from '../../../shared/domain/roles';
import type {
  AuthenticatedUser,
  TokenVerifier,
} from '../../../shared/application/ports/token-verifier.port';
import type { IssuedToken, TokenIssuer } from '../application/ports/token-issuer.port';

/** JWT HS256 `{ sub, role }` (ADR 0003). */
export class JwtTokenService implements TokenIssuer, TokenVerifier {
  constructor(
    private readonly secret: string,
    private readonly expiresInSeconds: number,
  ) {}

  issue(claims: { userId: string; role: UserRole }): IssuedToken {
    const accessToken = jwt.sign({ role: claims.role }, this.secret, {
      algorithm: 'HS256',
      subject: claims.userId,
      expiresIn: this.expiresInSeconds,
    });
    return { accessToken, expiresIn: this.expiresInSeconds };
  }

  verify(token: string): AuthenticatedUser | null {
    try {
      const payload = jwt.verify(token, this.secret, { algorithms: ['HS256'] });
      if (typeof payload === 'string') return null;
      const role = payload.role as unknown;
      if (typeof payload.sub !== 'string' || (role !== 'ORGANIZER' && role !== 'PARTICIPANT'))
        return null;
      return { userId: payload.sub, role };
    } catch {
      return null;
    }
  }
}
