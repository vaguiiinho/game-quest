import { notifySafely } from '../../../../shared/application/notify-safely';
import type { Clock } from '../../../../shared/application/ports/clock.port';
import type { RealtimeNotifier } from '../../../../shared/application/ports/realtime-notifier.port';
import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { assertAdmin, assertNotSelf, assertTargetManageable, userNotFound } from '../admin-actor';
import type { AccountMembershipGateway } from '../ports/account-membership.gateway';
import type { UserRepository } from '../ports/user.repository';

export type DeactivateUserInput = { actorId: string; userId: string };
export type DeactivateUserOutput = {
  userId: string;
  status: string;
  leadershipsCleared: number;
};

/**
 * R23/D7/D8: PENDING_APPROVAL|ACTIVE => DEACTIVATED. Em 1 transacao (com lock da linha do alvo):
 * muda o status e remove a lideranca semanal. Eventos so apos o commit.
 */
export class DeactivateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly membership: AccountMembershipGateway,
    private readonly uow: UnitOfWork,
    private readonly notifier: RealtimeNotifier,
    private readonly clock: Clock,
  ) {}

  async execute(input: DeactivateUserInput): Promise<DeactivateUserOutput> {
    await assertAdmin(this.users, input.actorId);
    assertNotSelf(input.actorId, input.userId);
    const now = this.clock.now();

    const outcome = await this.uow.run(async () => {
      const target = await this.users.findByIdForUpdate(UniqueEntityId.restore(input.userId));
      if (!target) throw userNotFound();
      assertTargetManageable(target);
      if (
        target.role === 'ORGANIZER' &&
        (await this.membership.countOpenSeasonsOrganizedBy(target.id.value)) > 0
      ) {
        throw new ConflictError(
          'USER_OWNS_OPEN_SEASONS',
          'The user organizes seasons that are not closed yet',
        );
      }
      target.deactivate(UniqueEntityId.restore(input.actorId), now);
      await this.users.save(target);
      const cleared = await this.membership.clearWeeklyLeadershipsOf(target.id.value, now);
      return { userId: target.id.value, status: target.status.value, cleared };
    });

    for (const c of outcome.cleared) {
      await notifySafely(() =>
        this.notifier.leaderChanged({
          seasonId: c.seasonId,
          clanId: c.clanId,
          userId: null,
          weekStart: c.weekStart.toISOString(),
        }),
      );
    }
    await notifySafely(() => this.notifier.accountDeactivated({ userId: outcome.userId }));
    return {
      userId: outcome.userId,
      status: outcome.status,
      leadershipsCleared: outcome.cleared.length,
    };
  }
}
