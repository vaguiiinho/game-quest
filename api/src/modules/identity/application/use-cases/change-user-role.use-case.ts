import type { UnitOfWork } from '../../../../shared/application/ports/unit-of-work.port';
import { ConflictError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { AssignableRole } from '../../domain/assignable-role.vo';
import { assertAdmin, assertNotSelf, assertTargetManageable, userNotFound } from '../admin-actor';
import type { AccountMembershipGateway } from '../ports/account-membership.gateway';
import type { UserRepository } from '../ports/user.repository';

export type ChangeUserRoleInput = { actorId: string; userId: string; role: string };
export type ChangeUserRoleOutput = { userId: string; role: string };

/** R24/D7: PARTICIPANT <-> ORGANIZER, com checagens de consistencia dentro da transacao (A7). */
export class ChangeUserRoleUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly membership: AccountMembershipGateway,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(input: ChangeUserRoleInput): Promise<ChangeUserRoleOutput> {
    await assertAdmin(this.users, input.actorId);
    const role = AssignableRole.create(input.role);
    assertNotSelf(input.actorId, input.userId);

    return this.uow.run(async () => {
      const target = await this.users.findByIdForUpdate(UniqueEntityId.restore(input.userId));
      if (!target) throw userNotFound();
      assertTargetManageable(target);
      if (
        target.role !== role.value &&
        role.value === 'ORGANIZER' &&
        (await this.membership.countOpenMembershipsOf(target.id.value)) > 0
      ) {
        throw new ConflictError(
          'USER_HAS_OPEN_MEMBERSHIPS',
          'The user is enrolled in seasons that are not closed yet',
        );
      }
      if (
        target.role !== role.value &&
        role.value === 'PARTICIPANT' &&
        (await this.membership.countOpenSeasonsOrganizedBy(target.id.value)) > 0
      ) {
        throw new ConflictError(
          'USER_OWNS_OPEN_SEASONS',
          'The user organizes seasons that are not closed yet',
        );
      }
      target.changeRole(role);
      await this.users.save(target);
      return { userId: target.id.value, role: target.role };
    });
  }
}
