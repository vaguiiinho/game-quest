import { ConflictError, ValidationError } from '../../../../shared/domain/errors/domain-error';
import type { Clock } from '../../../../shared/application/ports/clock.port';
import { AccountStatus } from '../../domain/account-status.vo';
import { isDemoSandboxEmail } from '../../domain/demo-sandbox-email';
import { Email } from '../../domain/email.vo';
import { PersonName } from '../../domain/person-name.vo';
import { PlainPassword } from '../../domain/plain-password.vo';
import { User } from '../../domain/user.entity';
import type { PasswordHasher } from '../ports/password-hasher.port';
import type { UserRepository } from '../ports/user.repository';

export type RegisterParticipantInput = { name: string; email: string; password: string };
export type RegisterParticipantOutput = {
  userId: string;
  name: string;
  email: string;
  role: string;
  status: string;
};

export class RegisterParticipantUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  async execute(input: RegisterParticipantInput): Promise<RegisterParticipantOutput> {
    const name = PersonName.create(input.name);
    const email = Email.create(input.email);
    const password = PlainPassword.create(input.password);
    if (isDemoSandboxEmail(email.value)) {
      throw new ValidationError('This e-mail domain is reserved', 'EMAIL_DOMAIN_RESERVED');
    }
    if (await this.users.existsByEmail(email)) {
      throw new ConflictError('EMAIL_ALREADY_IN_USE', 'E-mail already in use');
    }
    const user = User.create({
      name,
      email,
      passwordHash: await this.hasher.hash(password),
      role: 'PARTICIPANT',
      status: AccountStatus.pending(),
      now: this.clock.now(),
    });
    await this.users.save(user);
    return {
      userId: user.id.value,
      name: user.name.value,
      email: user.email.value,
      role: user.role,
      status: user.status.value,
    };
  }
}
