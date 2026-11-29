import type { Clock } from '../../../../shared/application/ports/clock.port';
import { ConflictError, ValidationError } from '../../../../shared/domain/errors/domain-error';
import { AccountStatus } from '../../domain/account-status.vo';
import { Email } from '../../domain/email.vo';
import { PersonName } from '../../domain/person-name.vo';
import { PlainPassword } from '../../domain/plain-password.vo';
import { User } from '../../domain/user.entity';
import type { PasswordHasher } from '../ports/password-hasher.port';
import type { UserRepository } from '../ports/user.repository';

export type BootstrapAdminInput = { name: string; email: string; password?: string };
export type BootstrapAdminAction = 'CREATED' | 'PROMOTED' | 'UNCHANGED';
export type BootstrapAdminOutput = { userId: string; action: BootstrapAdminAction };

/**
 * D4: garante o ADMIN do seed. Nao existe => cria (senha obrigatoria); ORGANIZER => promove
 * (mantem senha e historico); ADMIN => so garante ACTIVE; PARTICIPANT => aborta sem alterar.
 */
export class BootstrapAdminUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  async execute(input: BootstrapAdminInput): Promise<BootstrapAdminOutput> {
    const email = Email.create(input.email);
    const existing = await this.users.findByEmail(email);

    if (!existing) {
      if (!input.password) {
        throw new ValidationError('A password is required to create the admin account');
      }
      const user = User.create({
        name: PersonName.create(input.name),
        email,
        passwordHash: await this.hasher.hash(PlainPassword.create(input.password)),
        role: 'ADMIN',
        status: AccountStatus.active(),
        now: this.clock.now(),
      });
      await this.users.save(user);
      return { userId: user.id.value, action: 'CREATED' };
    }

    if (existing.role === 'PARTICIPANT' || existing.role === 'DEMO') {
      throw new ConflictError(
        'ADMIN_BOOTSTRAP_CONFLICT',
        'The e-mail belongs to a participant or demo account; refusing to promote it to admin',
      );
    }
    const promoted = existing.role === 'ORGANIZER';
    if (promoted) existing.promoteToAdmin();
    const activated = existing.ensureActive(this.clock.now());
    if (promoted || activated) await this.users.save(existing);
    return { userId: existing.id.value, action: promoted ? 'PROMOTED' : 'UNCHANGED' };
  }
}
