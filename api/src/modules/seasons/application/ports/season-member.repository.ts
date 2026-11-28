import type { UniqueEntityId } from '../../../../shared/domain/value-objects/unique-entity-id.vo';
import type { SeasonMember } from '../../domain/season-member.entity';

export interface SeasonMemberRepository {
  findById(id: UniqueEntityId): Promise<SeasonMember | null>;
  /** Como `findById`, mas bloqueia a linha (`SELECT ... FOR UPDATE`) ate o fim da transacao. */
  findByIdForUpdate(id: UniqueEntityId): Promise<SeasonMember | null>;
  findByUserAndSeason(
    userId: UniqueEntityId,
    seasonId: UniqueEntityId,
  ): Promise<SeasonMember | null>;
  findBySeason(seasonId: UniqueEntityId): Promise<SeasonMember[]>;
  findByUser(userId: UniqueEntityId): Promise<SeasonMember[]>;
  /** Insere. Viola (temporada, usuario) unico => ConflictError `ALREADY_ENROLLED`. */
  add(member: SeasonMember): Promise<void>;
  /**
   * Atualiza clanId e flags (lider, amarelo, vermelho). NAO sobrescreve `seasonXp`/`weeklyXp`
   * (contadores so mudam por UPDATE atomico na parte B).
   */
  save(member: SeasonMember): Promise<void>;
  /** Atualiza SOMENTE `is_weekly_leader` (nao sobrescreve cartoes nem contadores). */
  setWeeklyLeader(id: UniqueEntityId, isLeader: boolean): Promise<void>;
  remove(id: UniqueEntityId): Promise<void>;
}

export const SEASON_MEMBER_REPOSITORY = Symbol('SeasonMemberRepository');
