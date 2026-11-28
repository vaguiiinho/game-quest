import { redirect } from 'next/navigation';
import { getMe } from '@/lib/api/reads';
import { homeForRole } from '@/lib/roles';

/** Destino por papel, decidido por `getMe()` (o claim do JWT pode estar desatualizado, D15). */
export default async function HomePage(): Promise<never> {
  const me = await getMe();
  redirect(homeForRole(me.role));
}
