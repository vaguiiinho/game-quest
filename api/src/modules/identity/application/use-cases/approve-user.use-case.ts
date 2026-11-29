import type { Clock } from '../../../../shared/application/ports/clock.port';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { assertAdmin, assertNotSelf, assertTargetManageable, userNotFound } from '../admin-actor';
import type { UserRepository } from '../ports/user.repository';

export type ApproveUserInput = { actorId: string; userId: string };
export type ApproveUserOutput = { userId: string; status: string };

/** R23: PENDING_APPROVAL|DEACTIVATED => ACTIVE (aprovar/reativar). */
export class ApproveUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: ApproveUserInput): Promise<ApproveUserOutput> {
    await assertAdmin(this.users, input.actorId);
    assertNotSelf(input.actorId, input.userId);
    const target = await this.users.findById(UniqueEntityId.restore(input.userId));
    if (!target) throw userNotFound();
    assertTargetManageable(target);
    target.approve(UniqueEntityId.restore(input.actorId), this.clock.now());
    await this.users.save(target);
    return { userId: target.id.value, status: target.status.value };
  }
}
