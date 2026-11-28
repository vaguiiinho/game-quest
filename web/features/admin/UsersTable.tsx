'use client';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { AccountStatusBadge, RoleBadge } from '@/components/ui-rpg/AccountBadges';
import { formatDateTime } from '@/lib/format';
import { DURATION, EASE_OUT } from '@/lib/motion';
import type { AdminUserItem } from '@/lib/api/types';
import { UserActions } from './UserActions';

/** Célula cujo conteúdo colapsa (altura + fade) quando a linha sai da aba (A23). */
function Cell({ children, className = '', collapse }: { children: ReactNode; className?: string; collapse: boolean }) {
  return (
    <td className={`block p-0 md:table-cell ${className}`}>
      <motion.div
        className="overflow-hidden"
        exit={collapse ? { height: 0, opacity: 0 } : undefined}
        transition={{ duration: DURATION.base, ease: EASE_OUT }}
      >
        <div className="px-3 py-1.5 md:py-3">{children}</div>
      </motion.div>
    </td>
  );
}

type Props = { users: AdminUserItem[]; selfId: string; emptyText: string };

/** Tabela (md+) / cards (< md) de usuários; a linha cuja ação mudou o status sai da aba com animação. */
export function UsersTable({ users, selfId, emptyText }: Props) {
  const router = useRouter();
  const reduce = useReducedMotion() ?? false;
  const [gone, setGone] = useState<Set<string>>(new Set());
  const rows = users.filter((u) => !gone.has(u.userId));

  if (rows.length === 0) {
    return <p className="rounded-md border-2 border-dashed border-slate-600 p-6 text-center text-slate-400">{emptyText}</p>;
  }
  return (
    <div className="panel-rpg overflow-hidden">
      <table className="block w-full text-left text-sm md:table">
        <caption className="sr-only">Usuários cadastrados</caption>
        <thead className="sr-only md:not-sr-only md:table-header-group">
          <tr className="text-slate-300">
            <th scope="col" className="px-3 py-2">Nome e e-mail</th>
            <th scope="col" className="px-3 py-2">Papel</th>
            <th scope="col" className="px-3 py-2">Status</th>
            <th scope="col" className="px-3 py-2">Criado em</th>
            <th scope="col" className="px-3 py-2">Ações</th>
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          <AnimatePresence initial={false}>
            {rows.map((u) => (
              <motion.tr
                key={u.userId}
                layout={false}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: DURATION.base }}
                className="block border-t border-slate-700 first:border-t-0 md:table-row"
              >
                <Cell collapse={!reduce}>
                  <p className="font-semibold">{u.name}</p>
                  <p className="break-all text-xs text-slate-400">{u.email}</p>
                </Cell>
                <Cell collapse={!reduce}><RoleBadge role={u.role} /></Cell>
                <Cell collapse={!reduce}><AccountStatusBadge status={u.status} /></Cell>
                <Cell collapse={!reduce} className="text-slate-300"><time dateTime={u.createdAt}>{formatDateTime(u.createdAt)}</time></Cell>
                <Cell collapse={!reduce}>
                  <UserActions
                    userId={u.userId}
                    name={u.name}
                    role={u.role}
                    status={u.status}
                    isSelf={u.userId === selfId}
                    onLeftTab={(id) => setGone((g) => new Set(g).add(id))}
                    onChanged={() => router.refresh()}
                  />
                </Cell>
              </motion.tr>
            ))}
          </AnimatePresence>
        </tbody>
      </table>
    </div>
  );
}
