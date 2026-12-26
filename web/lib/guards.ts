import 'server-only';
import { redirect } from 'next/navigation';
import { getMe } from '@/lib/api/reads';
import { canOrganize } from '@/lib/roles';

/** Área do jogador: quem organiza (inclusive a conta demo, V1.5) vai para o painel (D15). */
export async function requirePlayerArea(): Promise<void> {
  const me = await getMe();
  if (canOrganize(me.role)) redirect('/organizer/seasons');
}
