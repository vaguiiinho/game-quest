import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { getMe } from '@/lib/api/reads';
import { homeForRole, isAdmin } from '@/lib/roles';

/** Área do administrador. Não-ADMIN volta para `/home`. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  if (!isAdmin(me.role)) redirect(homeForRole(me.role));
  return <>{children}</>;
}
