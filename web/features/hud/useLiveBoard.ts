'use client';
import { useEffect, useReducer } from 'react';
import type { Leaderboard } from '@/lib/api/types';
import { boardReducer, initBoard, type BoardState, type LeaderboardUpdate } from './leaderboard-state';
import { useSeasonEvent } from './SocketProvider';

/** Placar da temporada: dados do servidor + eventos ao vivo. `moves` se apaga em 2 s. */
export function useLiveBoard(seasonId: string, initial: Leaderboard): BoardState {
  const [board, dispatch] = useReducer(boardReducer, initial, initBoard);
  // Dados novos do servidor (router.refresh, reconexão) substituem o estado acumulado pelos eventos.
  if (board.source !== initial) dispatch({ type: 'reset', source: initial });

  const { moves } = board;
  useEffect(() => {
    if (Object.keys(moves).length === 0) return;
    const timer = setTimeout(() => dispatch({ type: 'clear-moves' }), 2000);
    return () => clearTimeout(timer);
  }, [moves]);

  useSeasonEvent<LeaderboardUpdate>('leaderboard:updated', (update) => {
    if (update.seasonId === seasonId) dispatch({ type: 'update', update });
  });
  return board;
}
