import type { UserRole } from '../../../../shared/domain/roles';
import type {
  AuthenticatedUser,
  TokenVerifier,
} from '../../../../shared/application/ports/token-verifier.port';
import type { PasswordHasher } from '../../application/ports/password-hasher.port';
import type { IssuedToken, TokenIssuer } from '../../application/ports/token-issuer.port';
import { PasswordHash } from '../../domain/password-hash.vo';
import type { PlainPassword } from '../../domain/plain-password.vo';

const FILL = 'x'.repeat(53);

/** Hasher deterministico e rapido para testes (formato bcrypt valido). */
export class FakePasswordHasher implements PasswordHasher {
  hash(plain: PlainPassword): Promise<PasswordHash> {
    const tag = Buffer.from(plain.value).toString('hex').slice(0, 53);
    return Promise.resolve(PasswordHash.create(`$2b$12$${(tag + FILL).slice(0, 53)}`));
  }

  async compare(plain: string, hash: PasswordHash): Promise<boolean> {
    const tag = Buffer.from(plain).toString('hex').slice(0, 53);
    return Promise.resolve(hash.value === `$2b$12$${(tag + FILL).slice(0, 53)}`);
  }
}

/** Token opaco `fake.<userId>.<role>` para testes (emite e verifica). */
export class FakeTokenService implements TokenIssuer, TokenVerifier {
  issue(claims: { userId: string; role: UserRole }): IssuedToken {
    return { accessToken: `fake.${claims.userId}.${claims.role}`, expiresIn: 28800 };
  }

  verify(token: string): AuthenticatedUser | null {
    const [prefix, userId, role] = token.split('.');
    if (prefix !== 'fake' || !userId || (role !== 'ORGANIZER' && role !== 'PARTICIPANT'))
      return null;
    return { userId, role };
  }
}
