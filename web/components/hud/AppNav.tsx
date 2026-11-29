import Link from 'next/link';
import { RoleBadge } from '@/components/ui-rpg/AccountBadges';
import { linkCls } from '@/components/ui-rpg/styles';
import type { UserRole } from '@/lib/api/types';
import { canOrganize, homeForRole, isAdmin, isDemo } from '@/lib/roles';

type Props = {
  name: string;
  role: UserRole;
  pending?: number;
  logoutAction: () => void | Promise<void>;
};

/** Cabeçalho principal. A conta demo (ADR 0009) só enxerga Avatar e o aviso de reset diário. */
export function AppNav({ name, role, pending = 0, logoutAction }: Props) {
  const home = homeForRole(role);
  const demo = isDemo(role);
  const admin = isAdmin(role);
  return (
    <header className="border-b-2 border-slate-700 bg-slate-900">
      <nav aria-label="Principal" className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2">
        <Link href={home} className="font-display text-lg font-bold tracking-wide text-amber-300">Game Quest</Link>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          {demo ? null : <Link href={home} className={linkCls}>{canOrganize(role) ? 'Painel do organizador' : 'Temporadas'}</Link>}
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
          {demo ? <RoleBadge role="DEMO" /> : null}
          <span className="text-slate-400">{name}</span>
          <form action={logoutAction}>
            <button type="submit" className="min-h-10 rounded-md px-2 text-slate-300 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400">Sair</button>
          </form>
        </div>
      </nav>
      {demo ? (
        <p className="mx-auto max-w-7xl px-4 pb-2 text-xs text-slate-400">Os dados desta conta são apagados todo dia às 03:00 (Brasília).</p>
      ) : null}
    </header>
  );
}
