'use client';
import { useRouter } from 'next/navigation';
import { useSeasonEvent } from './SocketProvider';

type LeaderChanged = { seasonId?: string; clanId?: string; userId?: string | null };

/** Folha sem UI: ao mudar o líder do meu clã (ou ficar sem líder), recarrega os dados do servidor. */
export function LeaderSync({ seasonId, myClanId }: { seasonId: string; myClanId: string | null }) {
  const router = useRouter();
  useSeasonEvent<LeaderChanged>('leader:changed', (p) => {
    if (p.seasonId && p.seasonId !== seasonId) return;
    if (p.clanId && myClanId && p.clanId !== myClanId) return;
    router.refresh();
  });
  return null;
}
