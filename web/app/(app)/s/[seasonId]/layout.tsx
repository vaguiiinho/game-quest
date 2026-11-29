import type { ReactNode } from 'react';
import { SocketProvider } from '@/features/hud/SocketProvider';
import { requireNotDemo } from '@/lib/guards';

export default async function SeasonLayout({ children, params }: { children: ReactNode; params: Promise<{ seasonId: string }> }) {
  // A conta demo não abre socket nem vê temporadas (ADR 0009): redireciona antes do SocketProvider.
  await requireNotDemo();
  const { seasonId } = await params;
  return <SocketProvider seasonId={seasonId}>{children}</SocketProvider>;
}
