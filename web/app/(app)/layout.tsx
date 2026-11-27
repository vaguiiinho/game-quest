import Link from 'next/link';
import type { ReactNode } from 'react';
import { ToastProvider } from '@/components/ui-rpg/Toast';
import { logoutAction } from '@/lib/actions/auth';
import { getMe } from '@/lib/api/reads';
import { linkCls } from '@/components/ui-rpg/styles';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  const home = me.role === 'ORGANIZER' ? '/organizer/seasons' : '/seasons';
  return (
    <ToastProvider>
      <header className="border-b-2 border-slate-700 bg-slate-900">
        <nav aria-label="Principal" className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2">
          <Link href={home} className="font-display text-lg font-bold tracking-wide text-amber-300">Game Quest</Link>
          <div className="flex items-center gap-4 text-sm">
            <Link href={home} className={linkCls}>{me.role === 'ORGANIZER' ? 'Painel do organizador' : 'Temporadas'}</Link>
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
