import type { Clock } from '../../../../shared/application/ports/clock.port';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/errors/domain-error';
import { isDemo } from '../../../../shared/domain/roles';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import { isDemoSandboxEmail } from '../../../identity/domain/demo-sandbox-email';
import { SeasonMember } from '../../domain/season-member.entity';
import type { ClanRepository } from '../ports/clan.repository';
import type { SeasonMemberRepository } from '../ports/season-member.repository';
import type { SeasonRepository } from '../ports/season.repository';
import type { UserDirectory, UserSummary } from '../ports/user-directory.port';
import { assertOrganizer, loadSeason } from '../season-guards';

export type EnrollMemberInput = {
  actorId: string;
  seasonId: string;
  clanId: string;
  participantEmail: string;
};
export type EnrollMemberOutput = { memberId: string; userId: string };

export class EnrollMemberUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly clans: ClanRepository,
    private readonly members: SeasonMemberRepository,
    private readonly users: UserDirectory,
    private readonly clock: Clock,
  ) {}

  async execute(input: EnrollMemberInput): Promise<EnrollMemberOutput> {
    const season = await loadSeason(this.seasons, input.seasonId);
    assertOrganizer(season, input.actorId);
    season.assertNotClosed();

    const clan = await this.clans.findById(UniqueEntityId.restore(input.clanId));
    if (!clan?.seasonId.equals(season.id))
      throw new NotFoundError('CLAN_NOT_FOUND', 'Clan not found in this season');

    const user = await this.findEnrollable(input.actorId, input.participantEmail);
    if (user.status !== 'ACTIVE') {
      throw new ValidationError('The user account is not active', 'USER_NOT_ACTIVE');
    }
    const userId = UniqueEntityId.restore(user.id);
    if (await this.members.findByUserAndSeason(userId, season.id)) {
      throw new ConflictError('ALREADY_ENROLLED', 'User is already enrolled in this season');
    }
    const member = SeasonMember.create({
      seasonId: season.id,
      userId,
      clanId: clan.id,
      now: this.clock.now(),
    });
    await this.members.add(member);
    return { memberId: member.id.value, userId: user.id };
  }

  private async findEnrollable(actorId: string, participantEmail: string): Promise<UserSummary> {
    const actor = await this.users.findById(actorId);
    const user = await this.users.findByEmail(participantEmail.trim().toLowerCase());
    if (actor && isDemo(actor.role)) return this.assertSandboxTarget(actor, user);

    if (!user) throw this.userNotFound();
    if (user.role === 'ORGANIZER' || user.role === 'ADMIN') {
      throw new ValidationError('Organizers cannot be season members', 'USER_IS_ORGANIZER');
    }
    if (user.role === 'DEMO') throw this.demoNotEnrollable();
    return user;
  }

  /** R36: o demo so inscreve ficticios; todo o resto responde igual, para nao revelar contas. */
  private assertSandboxTarget(actor: UserSummary, user: UserSummary | null): UserSummary {
    if (user?.id === actor.id) throw this.demoNotEnrollable();
    if (!user || !isDemo(user.role) || !isDemoSandboxEmail(user.email)) throw this.userNotFound();
    return user;
  }

  private userNotFound(): NotFoundError {
    return new NotFoundError('USER_NOT_FOUND', 'No user registered with this e-mail');
  }

  private demoNotEnrollable(): ValidationError {
    return new ValidationError('The demo account cannot be enrolled', 'USER_IS_DEMO');
  }
}
