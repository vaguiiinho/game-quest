import 'server-only';
import { redirect } from 'next/navigation';
import { getMe } from '@/lib/api/reads';
import { canOrganize, isDemo } from '@/lib/roles';

/** Área do jogador: organizador/admin vão para o painel (D15) e a conta demo para `/avatar` (V1.4). */
export async function requirePlayerArea(): Promise<void> {
  const me = await getMe();
  if (isDemo(me.role)) redirect('/avatar');
  if (canOrganize(me.role)) redirect('/organizer/seasons');
}

/** Rotas compartilhadas (ex.: resultados): só barra a conta demo, sem desviar organizadores. */
export async function requireNotDemo(): Promise<void> {
  const me = await getMe();
  if (isDemo(me.role)) redirect('/avatar');
}
