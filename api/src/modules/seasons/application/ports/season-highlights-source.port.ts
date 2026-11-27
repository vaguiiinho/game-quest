import type { MemberHighlightStat } from '../../domain/season-highlights';

/** Estatisticas agregadas por membro para o encerramento (R21). Implementacao Prisma na infraestrutura. */
export interface SeasonHighlightsSource {
  loadMemberStats(seasonId: string): Promise<MemberHighlightStat[]>;
}

export const SEASON_HIGHLIGHTS_SOURCE = Symbol('SeasonHighlightsSource');
