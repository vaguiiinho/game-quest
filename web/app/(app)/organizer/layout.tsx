import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { getMe } from '@/lib/api/reads';
import { canOrganize, homeForRole } from '@/lib/roles';

/** Área do organizador (ORGANIZER ou ADMIN). A API continua sendo a autoridade (ADR 0003). */
export default async function OrganizerLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  if (!canOrganize(me.role)) redirect(homeForRole(me.role));
  return <>{children}</>;
}
