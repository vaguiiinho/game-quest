'use client';
import { useState, useTransition } from 'react';
import { grantRecognitionTokenAction } from '@/lib/actions/gameplay';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { Modal } from '@/components/ui-rpg/Modal';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnGhost, btnPrimary, btnRpg, inputCls } from '@/components/ui-rpg/styles';
import type { FieldErrors } from '@/lib/schemas';

type Colleague = { memberId: string; name: string };

export function RecognitionTokenDialog({ seasonId, colleagues, tokenXp }: { seasonId: string; colleagues: Colleague[]; tokenXp: number }) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    start(async () => {
      const res = await grantRecognitionTokenAction({ seasonId, targetMemberId: target, reason });
      if (res.ok) {
        const name = colleagues.find((c) => c.memberId === target)?.name ?? 'colega';
        toast(`Token concedido: +${res.data?.amount ?? tokenXp} XP para ${name}`, 'success');
        setOpen(false);
        setReason('');
        setTarget('');
      } else {
        setErrors(res.fieldErrors ?? {});
        if (!res.fieldErrors) setFormError(res.message ?? null);
      }
    });
  }

  return (
    <>
      <button type="button" className={btnRpg} onClick={() => setOpen(true)}>
        Conceder token de reconhecimento
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Token de reconhecimento">
        <form onSubmit={submit} className="space-y-4" noValidate>
          <p className="text-sm text-slate-300">Reconheça um colega do clã com +{tokenXp} XP. Um token por semana de liderança.</p>
          <Field id="rt-target" label="Colega" error={errors.targetMemberId}>
            {(p) => (
              <select {...p} className={inputCls} value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="">Selecione...</option>
                {colleagues.map((c) => (
                  <option key={c.memberId} value={c.memberId}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field id="rt-reason" label="Motivo (10 a 500 caracteres)" error={errors.reason} help={`${reason.length}/500`}>
            {(p) => <textarea {...p} rows={3} maxLength={500} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
          {formError ? <Alert>{formError}</Alert> : null}
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancelar</button>
            <button type="submit" className={btnPrimary} disabled={pending}>{pending ? 'Enviando...' : 'Conceder'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
