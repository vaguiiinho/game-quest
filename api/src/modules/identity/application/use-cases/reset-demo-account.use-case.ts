import { randomUUID } from 'node:crypto';
import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import { Email } from '../../domain/email.vo';
import { PersonName } from '../../domain/person-name.vo';
import { PlainPassword } from '../../domain/plain-password.vo';
import { User } from '../../domain/user.entity';
import type { DemoAccountPurger, DemoPurgeCounts } from '../ports/demo-account-purger.port';
import type { DemoSandboxSeeder, SeedDemoSandboxOutput } from '../ports/demo-sandbox-seeder.port';
import type { PasswordHasher } from '../ports/password-hasher.port';
import type { UserRepository } from '../ports/user.repository';

export type ResetDemoAccountInput = { email: string; password: string; name?: string };
export type ResetDemoAccountOutput = {
  userId: string;
  previousUserId: string | null;
  action: 'CREATED' | 'RESET';
  purged: DemoPurgeCounts;
  sandbox: SeedDemoSandboxOutput;
};

export const DEMO_ACCOUNT_NAME = 'Conta Demo';

/**
 * R40: em 1 transacao, apaga o sandbox demo inteiro e recria a conta (id novo), os participantes
 * ficticios e a temporada de exemplo. E-mail de outro papel => `DEMO_RESET_CONFLICT`; mistura com
 * dados reais => `DEMO_RESET_UNSAFE`; nos dois casos nada muda.
 */
export class ResetDemoAccountUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly purger: DemoAccountPurger,
    private readonly seeder: DemoSandboxSeeder,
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
    // senha dos ficticios: aleatoria e descartada, ninguem faz login com eles
    const participantPassword = PlainPassword.create(`p1-${randomUUID()}`);
    const participantHash = await this.hasher.hash(participantPassword);
    const now = this.clock.now();

    return this.uow.run(async () => {
      const existing = await this.users.findByEmailForUpdate(email);
      if (existing && existing.role !== 'DEMO') {
        throw new ConflictError(
          'DEMO_RESET_CONFLICT',
          'The e-mail belongs to a non-demo account; refusing to reset it',
        );
      }
      const foreign = await this.purger.countForeignActions();
      if (Object.values(foreign).some((n) => n > 0)) {
        throw new ConflictError(
          'DEMO_RESET_UNSAFE',
          'Demo and real data are mixed; refusing to purge',
          { ...foreign },
        );
      }
      const purged = await this.purger.purgeSandbox();
      const demo = User.createDemo({ name, email, passwordHash, now });
      await this.users.save(demo);
      const sandbox = await this.seeder.execute({
        organizerId: demo.id.value,
        participantPasswordHash: participantHash.value,
      });
      return {
        userId: demo.id.value,
        previousUserId: existing?.id.value ?? null,
        action: existing ? 'RESET' : 'CREATED',
        purged,
        sandbox,
      };
    });
  }
}
