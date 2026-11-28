import {
  DomainError,
  ForbiddenError,
  UnauthorizedError,
} from '../../../../shared/domain/errors/domain-error';
import { Email } from '../../domain/email.vo';
import { PasswordHash } from '../../domain/password-hash.vo';
import type { PasswordHasher } from '../ports/password-hasher.port';
import type { TokenIssuer } from '../ports/token-issuer.port';
import type { UserRepository } from '../ports/user.repository';

export type AuthenticateUserInput = { email: string; password: string };
export type AuthenticateUserOutput = {
  accessToken: string;
  expiresIn: number;
  userId: string;
  role: string;
};

/** Hash valido, de senha aleatoria descartada: equaliza o tempo quando o e-mail nao existe. */
const DUMMY_HASH = PasswordHash.create(
  '$2b$12$tPH59q/QvnkNkGYWcYIA5eq7mvBOdxcoxULMeA7QZionNAU1i/NgO',
);

export class AuthenticateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenIssuer,
  ) {}

  async execute(input: AuthenticateUserInput): Promise<AuthenticateUserOutput> {
    const invalid = (): UnauthorizedError =>
      new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid credentials');
    let email: Email;
    try {
      email = Email.create(input.email);
    } catch (error) {
      if (error instanceof DomainError) throw invalid();
      throw error;
    }
    if (typeof input.password !== 'string' || input.password.length === 0) throw invalid();

    const user = await this.users.findByEmail(email);
    const matches = await this.hasher.compare(
      input.password,
      user ? user.passwordHash : DUMMY_HASH,
    );
    if (!user || !matches) throw invalid();

    // D2: so quem tem a senha correta descobre o status da conta
    if (user.status.value === 'PENDING_APPROVAL') {
      throw new ForbiddenError('ACCOUNT_PENDING_APPROVAL', 'Account is awaiting approval');
    }
    if (user.status.value === 'DEACTIVATED') {
      throw new ForbiddenError('ACCOUNT_DEACTIVATED', 'Account is deactivated');
    }

    const token = this.tokens.issue({ userId: user.id.value, role: user.role });
    return { ...token, userId: user.id.value, role: user.role };
  }
}
