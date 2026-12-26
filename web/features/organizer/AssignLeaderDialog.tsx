'use client';
import { useState } from 'react';
import { assignLeaderAction, removeMemberAction } from '@/lib/actions/organizer';
import { Alert } from '@/components/ui-rpg/Field';
import { Modal } from '@/components/ui-rpg/Modal';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnDanger, btnGhost, btnPrimary, btnRpg } from '@/components/ui-rpg/styles';
import { useRunAction } from '@/lib/hooks/useRunAction';

export function AssignLeaderDialog({ seasonId, clanId, memberId, memberName, disabled }: { seasonId: string; clanId: string; memberId: string; memberName: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const { run, pending, formError } = useRunAction();
  const toast = useToast();
  return (
    <>
      <button type="button" className={btnRpg} disabled={disabled} onClick={() => setOpen(true)} aria-label={`Definir ${memberName} como líder`}>Definir líder</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Definir líder da semana">
        <p className="mb-4 text-sm">{memberName} será o líder do clã na semana corrente e receberá um novo token de reconhecimento.</p>
        {formError ? <Alert>{formError}</Alert> : null}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancelar</button>
          <button type="button" className={btnPrimary} disabled={pending} onClick={() => run(() => assignLeaderAction({ seasonId, clanId, memberId }), () => { toast(`${memberName} é o novo líder`, 'success'); setOpen(false); })}>
            {pending ? 'Salvando...' : 'Confirmar'}
          </button>
        </div>
      </Modal>
    </>
  );
}

export function RemoveMemberButton({ seasonId, memberId, memberName }: { seasonId: string; memberId: string; memberName: string }) {
  const [open, setOpen] = useState(false);
  const { run, pending, formError } = useRunAction();
  const toast = useToast();
  return (
    <>
      <button type="button" className={btnDanger} onClick={() => setOpen(true)} aria-label={`Remover ${memberName}`}>Remover</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Remover membro">
        <p className="mb-4 text-sm">Remover {memberName} da temporada? Só é possível em rascunho.</p>
        {formError ? <Alert>{formError}</Alert> : null}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancelar</button>
          <button type="button" className={btnDanger} disabled={pending} onClick={() => run(() => removeMemberAction(seasonId, memberId), () => { toast('Membro removido', 'success'); setOpen(false); })}>Remover</button>
        </div>
      </Modal>
    </>
  );
}
