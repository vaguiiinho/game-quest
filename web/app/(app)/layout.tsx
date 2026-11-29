import { isRedirectError } from 'next/dist/client/components/redirect-error';
import type { ReactNode } from 'react';
import { ToastProvider } from '@/components/ui-rpg/Toast';
import { logoutAction } from '@/lib/actions/auth';
import { getMe, listUsers } from '@/lib/api/reads';
import { AppNav } from '@/components/hud/AppNav';
import { isAdmin } from '@/lib/roles';

async function pendingUsers(): Promise<number> {
  try {
    return (await listUsers({ status: 'PENDING_APPROVAL', limit: 1 })).counts.pending;
  } catch (error) {
    // redirect() (ex.: 401 -> /session-expired) precisa propagar; so o badge e opcional.
    if (isRedirectError(error)) throw error;
    return 0;
  }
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
