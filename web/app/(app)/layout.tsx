import type { ReactNode } from 'react';
import { ToastProvider } from '@/components/ui-rpg/Toast';
import { logoutAction } from '@/lib/actions/auth';
import { getMe, listUsers } from '@/lib/api/reads';
import { orNull } from '@/lib/api/safe';
import { AppNav } from '@/components/hud/AppNav';
import { isAdmin } from '@/lib/roles';

/** Só o badge é opcional: `orNull` engole a falha, mas propaga redirect() (ex.: 401 -> /session-expired). */
async function pendingUsers(): Promise<number> {
  return (await orNull(listUsers({ status: 'PENDING_APPROVAL', limit: 1 })))?.counts.pending ?? 0;
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  const admin = isAdmin(me.role);
  const pending = admin ? await pendingUsers() : 0;
  return (
    <ToastProvider>
      <AppNav name={me.name} role={me.role} pending={pending} logoutAction={logoutAction} />
      <main id="conteudo" className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </ToastProvider>
  );
}
