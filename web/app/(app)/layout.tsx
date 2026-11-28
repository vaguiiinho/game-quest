import { isRedirectError } from 'next/dist/client/components/redirect-error';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { ToastProvider } from '@/components/ui-rpg/Toast';
import { logoutAction } from '@/lib/actions/auth';
import { getMe, listUsers } from '@/lib/api/reads';
import { linkCls } from '@/components/ui-rpg/styles';
import { canOrganize, homeForRole, isAdmin } from '@/lib/roles';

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
  const home = homeForRole(me.role);
  const admin = isAdmin(me.role);
  const pending = admin ? await pendingUsers() : 0;
  return (
    <ToastProvider>
      <header className="border-b-2 border-slate-700 bg-slate-900">
        <nav aria-label="Principal" className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2">
          <Link href={home} className="font-display text-lg font-bold tracking-wide text-amber-300">Game Quest</Link>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <Link href={home} className={linkCls}>{canOrganize(me.role) ? 'Painel do organizador' : 'Temporadas'}</Link>
            {admin ? (
              <Link
                href="/admin/users"
                className={`${linkCls} inline-flex items-center gap-1.5`}
                aria-label={pending > 0 ? `Usuários, ${pending} ${pending === 1 ? 'pendente' : 'pendentes'}` : 'Usuários'}
              >
                Usuários
                {pending > 0 ? (
                  <span aria-hidden="true" className="rounded-full bg-amber-300 px-1.5 text-xs font-bold text-slate-950">{pending}</span>
                ) : null}
              </Link>
            ) : null}
            <Link href="/avatar" className={linkCls}>Avatar</Link>
            <span className="text-slate-400">{me.name}</span>
            <form action={logoutAction}>
              <button type="submit" className="min-h-10 rounded-md px-2 text-slate-300 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">Sair</button>
            </form>
          </div>
        </nav>
      </header>
      <main id="conteudo" className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </ToastProvider>
  );
}
