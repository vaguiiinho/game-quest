import type { SeasonRole } from '../../domain/roles';

export type SeasonAccessResult = { exists: boolean; role: SeasonRole | null };

/**
 * Resolve o papel do usuario numa temporada (R2): organizador dono, participante membro, ou `null`.
 * Implementado pelo modulo seasons; consumido pelo `SeasonScopeGuard`.
 */
export interface SeasonAccess {
  resolve(userId: string, seasonId: string): Promise<SeasonAccessResult>;
}

export const SEASON_ACCESS = Symbol('SeasonAccess');
