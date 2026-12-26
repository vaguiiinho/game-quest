import type { ReactNode } from 'react';
import { SocketProvider } from '@/features/hud/SocketProvider';
import { getMe } from '@/lib/api/reads';
import { isDemo } from '@/lib/roles';

export default async function SeasonLayout({ children, params }: { children: ReactNode; params: Promise<{ seasonId: string }> }) {
  const [me, { seasonId }] = await Promise.all([getMe(), params]);
  // A API recusa o socket da conta demo (ADR 0010): sem provider, os hooks de evento ficam inertes.
  if (isDemo(me.role)) return <>{children}</>;
  return <SocketProvider seasonId={seasonId}>{children}</SocketProvider>;
}
