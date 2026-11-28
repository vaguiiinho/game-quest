'use client';
import { useState, useTransition } from 'react';
import { issueCardAction } from '@/lib/actions/gameplay';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { Modal } from '@/components/ui-rpg/Modal';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnDanger, btnGhost, btnPrimary, inputCls } from '@/components/ui-rpg/styles';
import { formatDateTime } from '@/lib/format';
import type { FieldErrors } from '@/lib/schemas';

const DURATIONS = [1, 3, 7, 14, 30] as const;
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

type Props = { seasonId: string; memberId: string; memberName: string; type: 'YELLOW' | 'RED'; disabled?: boolean };

export function CardDialog({ seasonId, memberId, memberName, type, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [duration, setDuration] = useState<string>('3');
  const [custom, setCustom] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const isRed = type === 'RED';

  const [openedAt, setOpenedAt] = useState(0);
  const computeUntil = (nowMs: number) => {
    if (!isRed) return undefined;
    if (duration === 'custom') return custom ? new Date(custom).toISOString() : undefined;
    return new Date(nowMs + Number(duration) * 86400000).toISOString();
  };
  const until = computeUntil(openedAt);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    start(async () => {
      const res = await issueCardAction({ seasonId, memberId, type, reason, suspendedUntil: computeUntil(Date.now()) });
      if (res.ok) {
        toast(type === 'YELLOW' ? `Cartão amarelo aplicado a ${memberName}` : `Cartão vermelho aplicado a ${memberName}`, 'success');
        setOpen(false);
        setReason('');
      } else if (res.fieldErrors) setErrors(res.fieldErrors);
      else setFormError(res.message ?? null);
    });
  }

  return (
    <>
      <button type="button" disabled={disabled} className={isRed ? btnDanger : btnGhost} onClick={() => { setOpenedAt(Date.now()); setOpen(true); }}>
        {isRed ? 'Cartão vermelho' : 'Cartão amarelo'}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${isRed ? 'Cartão vermelho' : 'Cartão amarelo'}: ${memberName}`} tilt>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field id={`card-reason-${type}`} label="Motivo (10 a 500 caracteres)" error={errors.reason} help={`${reason.length}/500`}>
            {(p) => <textarea {...p} rows={3} maxLength={500} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
          {isRed ? (
            <>
              <Field id="card-duration" label="Duração da suspensão" error={errors.suspendedUntil}>
                {(p) => (
                  <select {...p} className={inputCls} value={duration} onChange={(e) => setDuration(e.target.value)}>
                    {DURATIONS.map((d) => (
                      <option key={d} value={d}>{d === 1 ? '1 dia' : `${d} dias`}</option>
                    ))}
                    <option value="custom">Personalizado</option>
                  </select>
                )}
              </Field>
              {duration === 'custom' ? (
                <Field id="card-custom" label="Suspenso até" help="No máximo 30 dias a partir de agora">
                  {(p) => <input {...p} type="datetime-local" className={inputCls} value={custom} min={toLocalInput(new Date(openedAt))} onChange={(e) => setCustom(e.target.value)} />}
                </Field>
              ) : null}
              <p className="text-sm text-slate-300">Termina em: <strong>{until ? formatDateTime(until) : '—'}</strong></p>
            </>
          ) : (
            <p className="text-sm text-slate-300">A próxima aprovação individual do membro valerá 0 XP.</p>
          )}
          {formError ? <Alert>{formError}</Alert> : null}
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancelar</button>
            <button type="submit" className={btnPrimary} disabled={pending}>{pending ? 'Aplicando...' : 'Aplicar cartão'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
