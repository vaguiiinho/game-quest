'use client';
import { useState } from 'react';
import { saveClanAction } from '@/lib/actions/organizer';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { Modal } from '@/components/ui-rpg/Modal';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnGhost, btnPrimary, btnRpg, inputCls } from '@/components/ui-rpg/styles';
import { useRunAction } from './useRunAction';

type Props = { seasonId: string; clan?: { clanId: string; name: string; colorHex: string }; disabled?: boolean };

export function ClanFormDialog({ seasonId, clan, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(clan?.name ?? '');
  const [color, setColor] = useState(clan?.colorHex ?? '#6366F1');
  const { run, pending, errors, formError } = useRunAction();
  const toast = useToast();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(() => saveClanAction({ seasonId, clanId: clan?.clanId, name, colorHex: color }), () => {
      toast(clan ? 'Clã atualizado' : 'Clã criado', 'success');
      setOpen(false);
      if (!clan) setName('');
    });
  }
  return (
    <>
      <button type="button" className={btnRpg} disabled={disabled} onClick={() => setOpen(true)}>{clan ? 'Editar' : 'Novo clã'}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={clan ? 'Editar clã' : 'Novo clã'}>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field id={`clan-name-${clan?.clanId ?? 'new'}`} label="Nome" error={errors.name}>{(p) => <input {...p} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field id={`clan-color-${clan?.clanId ?? 'new'}`} label="Cor (#RRGGBB)" error={errors.colorHex}>
            {(p) => (
              <div className="flex gap-2">
                <input type="color" aria-label="Seletor de cor" value={/^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#000000'} onChange={(e) => setColor(e.target.value.toUpperCase())} className="h-10 w-12 rounded-md border-2 border-slate-600 bg-slate-800" />
                <input {...p} className={`${inputCls} font-mono`} value={color} onChange={(e) => setColor(e.target.value)} />
              </div>
            )}
          </Field>
          {formError ? <Alert>{formError}</Alert> : null}
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancelar</button>
            <button type="submit" className={btnPrimary} disabled={pending}>{pending ? 'Salvando...' : 'Salvar'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
