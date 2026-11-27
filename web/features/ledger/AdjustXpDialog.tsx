'use client';
import { useState, useTransition } from 'react';
import { adjustXpAction } from '@/lib/actions/gameplay';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { Modal } from '@/components/ui-rpg/Modal';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnGhost, btnPrimary, btnRpg, inputCls } from '@/components/ui-rpg/styles';
import type { FieldErrors } from '@/lib/schemas';

type Props = { seasonId: string; members: { id: string; name: string }[]; clans: { id: string; name: string }[] };

export function AdjustXpDialog({ seasonId, members, clans }: Props) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<'MEMBER' | 'CLAN'>('MEMBER');
  const [targetId, setTargetId] = useState('');
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const options = target === 'MEMBER' ? members : clans;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    start(async () => {
      const res = await adjustXpAction({ seasonId, target, targetId, delta, reason });
      if (res.ok) {
        const n = res.data?.appliedAmount ?? 0;
        toast(`Ajuste aplicado: ${n > 0 ? '+' : ''}${n} XP`, 'success');
        setOpen(false);
        setDelta('');
        setReason('');
      } else if (res.fieldErrors) setErrors(res.fieldErrors);
      else setFormError(res.message ?? null);
    });
  }

  return (
    <>
      <button type="button" className={btnRpg} onClick={() => setOpen(true)}>Ajustar XP</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Ajustar XP">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field id="adj-target" label="Alvo">
            {(p) => (
              <select {...p} className={inputCls} value={target} onChange={(e) => { setTarget(e.target.value as 'MEMBER' | 'CLAN'); setTargetId(''); }}>
                <option value="MEMBER">Membro</option>
                <option value="CLAN">Clã</option>
              </select>
            )}
          </Field>
          <Field id="adj-id" label={target === 'MEMBER' ? 'Membro' : 'Clã'} error={errors.targetId}>
            {(p) => (
              <select {...p} className={inputCls} value={targetId} onChange={(e) => setTargetId(e.target.value)}>
                <option value="">Selecione...</option>
                {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            )}
          </Field>
          <Field id="adj-delta" label="Ajuste de XP (use + ou -)" error={errors.delta} help="Contadores nunca ficam abaixo de 0; o valor aplicado pode ser menor.">
            {(p) => <input {...p} inputMode="numeric" className={inputCls} value={delta} onChange={(e) => setDelta(e.target.value)} />}
          </Field>
          <Field id="adj-reason" label="Motivo (10 a 500 caracteres)" error={errors.reason}>
            {(p) => <textarea {...p} rows={3} maxLength={500} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
          {formError ? <Alert>{formError}</Alert> : null}
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancelar</button>
            <button type="submit" className={btnPrimary} disabled={pending}>{pending ? 'Aplicando...' : 'Aplicar ajuste'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
