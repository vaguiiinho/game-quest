import type { ReactNode } from 'react';
import type { AccountStatus, UserRole } from '@/lib/api/types';

function Badge({ cls, icon, children }: { cls: string; icon: ReactNode; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs font-medium ${cls}`}>
      <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
        {icon}
      </svg>
      {children}
    </span>
  );
}

const STATUS: Record<AccountStatus, { label: string; cls: string; icon: ReactNode }> = {
  PENDING_APPROVAL: {
    label: 'Pendente',
    cls: 'border-amber-300 text-amber-300',
    icon: <path d="M8 3v5l3 2M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />,
  },
  ACTIVE: {
    label: 'Ativo',
    cls: 'border-emerald-400 text-emerald-300',
    icon: <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  },
  DEACTIVATED: {
    label: 'Desativado',
    cls: 'border-rose-400 text-rose-400',
    icon: <path d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM3.5 3.5l9 9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />,
  },
};

const ROLE: Record<UserRole, { label: string; cls: string; icon: ReactNode }> = {
  ADMIN: {
    label: 'Admin',
    cls: 'border-gold-400 text-gold-300',
    icon: <path d="M2 12l-1-7 4 3 3-5 3 5 4-3-1 7z" fill="currentColor" />,
  },
  ORGANIZER: {
    label: 'Organizador',
    cls: 'border-indigo-400 text-indigo-300',
    icon: <path d="M3 5h8l2 2-2 2H3zM8 9v5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />,
  },
  PARTICIPANT: {
    label: 'Participante',
    cls: 'border-slate-400 text-slate-300',
    icon: <path d="M13 2L5 10M3 9l4 4M2 14l2-2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />,
  },
  DEMO: {
    label: 'Conta demo',
    cls: 'border-sky-400 text-sky-300',
    icon: <path d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM8 7v4M8 4.8v.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />,
  },
};

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const s = STATUS[status];
  return (
    <Badge cls={s.cls} icon={s.icon}>
      {s.label}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: UserRole }) {
  const r = ROLE[role];
  return (
    <Badge cls={r.cls} icon={r.icon}>
      {r.label}
    </Badge>
  );
}
