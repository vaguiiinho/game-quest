'use client';
import { useState, useTransition } from 'react';
import { approveUserAction, changeUserRoleAction, deactivateUserAction } from '@/lib/actions/admin';
import type { AccountStatus, UserRole } from '@/lib/api/types';
import { Modal } from '@/components/ui-rpg/Modal';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnDanger, btnGhost, btnPrimary, btnRpg } from '@/components/ui-rpg/styles';
import { messageForCode } from '@/lib/errors/messages';

type Props = {
  userId: string;
  name: string;
  role: UserRole;
  status: AccountStatus;
  isSelf: boolean;
  /** Chamado após sucesso quando a linha deixa a aba atual (status mudou). */
  onLeftTab?: (userId: string) => void;
  /** Chamado após qualquer sucesso (ex.: `router.refresh`). */
  onChanged?: () => void;
};

type Confirm = 'deactivate' | 'promote' | 'demote' | null;

const COPY: Record<Exclude<Confirm, null>, { title: string; body: (n: string) => string; confirm: string }> = {
  deactivate: {
    title: 'Desativar conta',
    body: (n) => `Desativar ${n}? Ele perderá o acesso imediatamente. Se for líder semanal, a liderança será removida.`,
    confirm: 'Desativar',
  },
  promote: { title: 'Promover a organizador', body: (n) => `Promover ${n} a organizador? O novo papel vale já no próximo acesso.`, confirm: 'Promover' },
  demote: { title: 'Rebaixar a participante', body: (n) => `Rebaixar ${n} a participante? Ele perde o acesso ao painel do organizador.`, confirm: 'Rebaixar' },
};

/** Ações de conta visíveis (sem menu escondido). ADMIN e a própria linha não têm ações. */
export function UserActions({ userId, name, role, status, isSelf, onLeftTab, onChanged }: Props) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [error, setError] = useState<string | null>(null);

  if (role === 'ADMIN' || isSelf) {
    return <span className="text-sm text-slate-400">{isSelf ? 'Você' : 'Sem ações'}</span>;
  }

  function run(kind: 'approve' | Exclude<Confirm, null>) {
    setError(null);
    start(async () => {
      const res =
        kind === 'approve'
          ? await approveUserAction({ userId })
          : kind === 'deactivate'
            ? await deactivateUserAction({ userId })
            : await changeUserRoleAction({ userId, role: kind === 'promote' ? 'ORGANIZER' : 'PARTICIPANT' });
      if (!res.ok) {
        setConfirm(null);
        setError(res.message ?? messageForCode(res.code));
        return;
      }
      setConfirm(null);
      const done =
        kind === 'approve'
          ? status === 'DEACTIVATED'
            ? `${name} reativado(a)`
            : `${name} aprovado(a)`
          : kind === 'deactivate'
            ? `${name} desativado(a)`
            : kind === 'promote'
              ? `${name} agora é organizador(a)`
              : `${name} agora é participante`;
      toast(done, 'success');
      if (kind === 'approve' || kind === 'deactivate') onLeftTab?.(userId);
      onChanged?.();
    });
  }

  const label = (verb: string) => `${verb} ${name}`;
  return (
    <div className="space-y-2" aria-busy={pending}>
      <div className="flex flex-wrap gap-2">
        {status !== 'ACTIVE' ? (
          <button type="button" disabled={pending} aria-label={label(status === 'DEACTIVATED' ? 'Reativar' : 'Aprovar')} onClick={() => run('approve')} className={`${btnPrimary} bg-emerald-400 hover:bg-emerald-300`}>
            {status === 'DEACTIVATED' ? 'Reativar' : 'Aprovar'}
          </button>
        ) : null}
        {status === 'ACTIVE' && role === 'PARTICIPANT' ? (
          <button type="button" disabled={pending} aria-label={label('Promover a organizador:')} onClick={() => setConfirm('promote')} className={btnRpg}>
            Promover a organizador
          </button>
        ) : null}
        {status === 'ACTIVE' && role === 'ORGANIZER' ? (
          <button type="button" disabled={pending} aria-label={label('Rebaixar a participante:')} onClick={() => setConfirm('demote')} className={btnRpg}>
            Rebaixar a participante
          </button>
        ) : null}
        {status !== 'DEACTIVATED' ? (
          <button type="button" disabled={pending} aria-label={label('Desativar')} onClick={() => setConfirm('deactivate')} className={btnDanger}>
            Desativar
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-rose-300">
          {error}
        </p>
      ) : null}
      <Modal open={confirm != null} onClose={() => setConfirm(null)} title={confirm ? COPY[confirm].title : ''}>
        {confirm ? (
          <>
            <p className="text-sm">{COPY[confirm].body(name)}</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={btnGhost} onClick={() => setConfirm(null)}>Cancelar</button>
              <button type="button" className={confirm === 'deactivate' ? btnDanger : btnPrimary} disabled={pending} onClick={() => run(confirm)}>
                {pending ? 'Salvando...' : COPY[confirm].confirm}
              </button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
