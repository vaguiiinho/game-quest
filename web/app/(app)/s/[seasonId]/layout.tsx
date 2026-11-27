import type { ReactNode } from 'react';
import { SocketProvider } from '@/features/hud/SocketProvider';

export default async function SeasonLayout({ children, params }: { children: ReactNode; params: Promise<{ seasonId: string }> }) {
  const { seasonId } = await params;
  return <SocketProvider seasonId={seasonId}>{children}</SocketProvider>;
}
