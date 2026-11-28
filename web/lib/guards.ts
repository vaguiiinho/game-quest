import 'server-only';
import { redirect } from 'next/navigation';
import { getMe } from '@/lib/api/reads';
import { canOrganize } from '@/lib/roles';

/** Área do jogador: organizador/admin vão para o painel (D15; antes feito pelo proxy). */
export async function redirectOrganizerToPanel(): Promise<void> {
  const me = await getMe();
  if (canOrganize(me.role)) redirect('/organizer/seasons');
}
