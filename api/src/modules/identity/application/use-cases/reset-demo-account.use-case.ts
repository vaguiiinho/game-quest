import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import { Email } from '../../domain/email.vo';
import { PersonName } from '../../domain/person-name.vo';
import { PlainPassword } from '../../domain/plain-password.vo';
import { User } from '../../domain/user.entity';
import type { DemoAccountPurger, DemoPurgeCounts } from '../ports/demo-account-purger.port';
import type { PasswordHasher } from '../ports/password-hasher.port';
import type { UserRepository } from '../ports/user.repository';

export type ResetDemoAccountInput = { email: string; password: string; name?: string };
export type ResetDemoAccountOutput = {
  userId: string;
  previousUserId: string | null;
  action: 'CREATED' | 'RESET';
  purged: DemoPurgeCounts;
};

export const DEMO_ACCOUNT_NAME = 'Conta Demo';
const NOTHING_PURGED: DemoPurgeCounts = {
  memberships: 0,
  submissions: 0,
  cards: 0,
  leaderLogs: 0,
};

/**
 * R32/D7: apaga e recria a conta demo com id novo, em 1 transacao. So atua em `role = DEMO`;
 * e-mail de outro papel => `DEMO_RESET_CONFLICT` sem alterar nada.
 */
export class ResetDemoAccountUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly purger: DemoAccountPurger,
    private readonly hasher: PasswordHasher,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(input: ResetDemoAccountInput): Promise<ResetDemoAccountOutput> {
    // validacao e bcrypt (lento) fora da transacao
    const email = Email.create(input.email);
    const password = PlainPassword.create(input.password);
    const name = PersonName.create(input.name ?? DEMO_ACCOUNT_NAME);
    const passwordHash = await this.hasher.hash(password);
    const now = this.clock.now();

    return this.uow.run(async () => {
      const existing = await this.users.findByEmailForUpdate(email);
      let purged = NOTHING_PURGED;
      if (existing) {
        if (existing.role !== 'DEMO') {
          throw new ConflictError(
            'DEMO_RESET_CONFLICT',
            'The e-mail belongs to a non-demo account; refusing to reset it',
          );
        }
        const foreign = await this.purger.countForeignActions(existing.id.value);
        if (Object.values(foreign).reduce((sum, n) => sum + n, 0) > 0) {
          throw new ConflictError(
            'DEMO_RESET_UNSAFE',
            'The demo account acted on other users data; refusing to purge',
            { ...foreign },
          );
        }
        purged = await this.purger.purgeAccount(existing.id.value);
      }
      const demo = User.createDemo({ name, email, passwordHash, now });
      await this.users.save(demo);
      return {
        userId: demo.id.value,
        previousUserId: existing?.id.value ?? null,
        action: existing ? 'RESET' : 'CREATED',
        purged,
      };
    });
  }
}
