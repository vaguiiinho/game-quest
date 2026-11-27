import { ConflictError, NotFoundError } from '../../../../shared/domain/errors/domain-error';
import { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonMemberRepository } from '../ports/season-member.repository';
import type { SeasonRepository } from '../ports/season.repository';
import { assertOrganizer, loadSeason } from '../season-guards';

export type RemoveMemberInput = { actorId: string; memberId: string };
export type RemoveMemberOutput = { memberId: string };

export class RemoveMemberUseCase {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
  ) {}

  async execute(input: RemoveMemberInput): Promise<RemoveMemberOutput> {
    const member = await this.members.findById(UniqueEntityId.restore(input.memberId));
    if (!member) throw new NotFoundError('MEMBER_NOT_FOUND', 'Member not found');
    const season = await loadSeason(this.seasons, member.seasonId.value);
    assertOrganizer(season, input.actorId);
    if (season.status !== 'DRAFT') {
      throw new ConflictError(
        'INVALID_SEASON_STATUS',
        'Members can only be removed while the season is in DRAFT',
      );
    }
    await this.members.remove(member.id);
    return { memberId: member.id.value };
  }
}
