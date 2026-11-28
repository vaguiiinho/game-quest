import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import type { Clock } from '../../../../shared/application/ports/clock.port';
import { AccountStatus } from '../../domain/account-status.vo';
import { Email } from '../../domain/email.vo';
import { PersonName } from '../../domain/person-name.vo';
import { PlainPassword } from '../../domain/plain-password.vo';
import { User } from '../../domain/user.entity';
import type { PasswordHasher } from '../ports/password-hasher.port';
import type { UserRepository } from '../ports/user.repository';

export type CreateOrganizerInput = { name: string; email: string; password: string };
export type CreateOrganizerOutput = { userId: string };

/** Uso restrito a fixtures/testes (V1.1: o seed usa `bootstrap-admin`); cria a conta ACTIVE. */
export class CreateOrganizerUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  async execute(input: CreateOrganizerInput): Promise<CreateOrganizerOutput> {
    const name = PersonName.create(input.name);
    const email = Email.create(input.email);
    const password = PlainPassword.create(input.password);
    if (await this.users.existsByEmail(email)) {
      throw new ConflictError('EMAIL_ALREADY_IN_USE', 'E-mail already in use');
    }
    const user = User.create({
      name,
      email,
      passwordHash: await this.hasher.hash(password),
      role: 'ORGANIZER',
      status: AccountStatus.active(),
      now: this.clock.now(),
    });
    await this.users.save(user);
    return { userId: user.id.value };
  }
}
