import type {
  SeasonAccess,
  SeasonAccessResult,
} from '../../../shared/application/ports/season-access.port';
import { UniqueEntityId } from '../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonMemberRepository } from './ports/season-member.repository';
import type { SeasonRepository } from './ports/season.repository';

/** Servico de aplicacao (nao e use case) que resolve o `SeasonRole` para o `SeasonScopeGuard` (R2). */
export class SeasonAccessService implements SeasonAccess {
  constructor(
    private readonly seasons: SeasonRepository,
    private readonly members: SeasonMemberRepository,
  ) {}

  async resolve(userId: string, seasonId: string): Promise<SeasonAccessResult> {
    const season = await this.seasons.findById(UniqueEntityId.restore(seasonId));
    if (!season) return { exists: false, role: null };
    const user = UniqueEntityId.restore(userId);
    if (season.isOrganizedBy(user)) return { exists: true, role: 'ORGANIZER' };
    const member = await this.members.findByUserAndSeason(user, season.id);
    return { exists: true, role: member ? 'PARTICIPANT' : null };
  }
}
