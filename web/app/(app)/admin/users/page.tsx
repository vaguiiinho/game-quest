import Link from 'next/link';
import { UsersTable } from '@/features/admin/UsersTable';
import { PageHeader } from '@/components/ui-rpg/PageHeader';
import { btnGhost, btnRpg, inputCls, linkCls } from '@/components/ui-rpg/styles';
import { getMe, listUsers } from '@/lib/api/reads';
import type { AccountStatus } from '@/lib/api/types';

export const metadata = { title: 'Usuários | Game Quest' };

const TABS: { status: AccountStatus; label: string; count: 'pending' | 'active' | 'deactivated'; empty: string }[] = [
  { status: 'PENDING_APPROVAL', label: 'Pendentes', count: 'pending', empty: 'Nenhum cadastro pendente.' },
  { status: 'ACTIVE', label: 'Ativos', count: 'active', empty: 'Nenhum usuário ativo.' },
  { status: 'DEACTIVATED', label: 'Desativados', count: 'deactivated', empty: 'Nenhum usuário desativado.' },
];

type SP = { status?: string; q?: string; cursor?: string };

function parseStatus(v: string | undefined): AccountStatus {
  return TABS.find((t) => t.status === v)?.status ?? 'PENDING_APPROVAL';
}

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const status = parseStatus(sp.status);
  const q = sp.q?.trim().slice(0, 80) || undefined;
  const [me, page] = await Promise.all([getMe(), listUsers({ status, q, cursor: sp.cursor, limit: 20 })]);
  const href = (extra: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const all = { status, q, ...extra };
    for (const [k, v] of Object.entries(all)) if (v) params.set(k, v);
    return `/admin/users?${params.toString()}`;
  };
  const tab = TABS.find((t) => t.status === status)!;

  return (
    <>
      <PageHeader
        title="Usuários"
        actions={
          <form action="/admin/users" method="get" role="search" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="status" value={status} />
            <label htmlFor="user-q" className="sr-only">Buscar por nome ou e-mail</label>
            <input id="user-q" name="q" type="search" defaultValue={q} maxLength={80} placeholder="Buscar nome ou e-mail" className={`${inputCls} w-56`} />
            <button type="submit" className={btnRpg}>Buscar</button>
          </form>
        }
      />
      <nav aria-label="Status da conta" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.status}
            href={href({ status: t.status, cursor: undefined })}
            aria-current={t.status === status ? 'page' : undefined}
            className={`inline-flex min-h-10 items-center gap-2 border-b-2 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${
              t.status === status ? 'border-gold-400 text-gold-300' : 'border-transparent text-slate-300 hover:bg-slate-800'
            }`}
          >
            {t.label}
            <span className="rounded-full bg-slate-800 px-2 font-mono text-xs tabular-nums">{page.counts[t.count]}</span>
          </Link>
        ))}
      </nav>
      <UsersTable
        users={page.items}
        selfId={me.userId}
        emptyText={q ? `Nenhum resultado para "${q}".` : tab.empty}
      />
      {q && page.items.length === 0 ? (
        <p className="mt-3 text-center"><Link href={href({ q: undefined })} className={linkCls}>Limpar busca</Link></p>
      ) : null}
      {page.nextCursor ? (
        <p className="mt-4 text-center"><Link href={href({ cursor: page.nextCursor })} className={btnGhost}>Carregar mais</Link></p>
      ) : null}
    </>
  );
}
