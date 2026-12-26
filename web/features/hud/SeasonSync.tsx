'use client';
import { useRouter } from 'next/navigation';
import { useSeasonEvent } from './SocketProvider';

type LeaderChanged = { seasonId?: string; clanId?: string; userId?: string | null };

/**
 * Folha sem UI que recarrega os dados do servidor quando o líder do meu clã muda e quando o socket
 * reconecta (os eventos emitidos durante a queda se perdem).
 */
export function SeasonSync({ seasonId, myClanId }: { seasonId: string; myClanId: string | null }) {
  const router = useRouter();
  // O socket só chega ao contexto depois da primeira tentativa: aqui `connect` significa reconexão.
  useSeasonEvent('connect', () => router.refresh());
  useSeasonEvent<LeaderChanged>('leader:changed', (p) => {
    if (p.seasonId && p.seasonId !== seasonId) return;
    if (p.clanId && myClanId && p.clanId !== myClanId) return;
    router.refresh();
  });
  return null;
}
