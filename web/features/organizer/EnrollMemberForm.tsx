'use client';
import { useState } from 'react';
import { enrollMemberAction } from '@/lib/actions/organizer';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnPrimary, inputCls } from '@/components/ui-rpg/styles';
import { useRunAction } from './useRunAction';

export function EnrollMemberForm({ seasonId, clans, disabled }: { seasonId: string; clans: { id: string; name: string }[]; disabled?: boolean }) {
  const [email, setEmail] = useState('');
  const [clanId, setClanId] = useState('');
  const { run, pending, errors, formError } = useRunAction();
  const toast = useToast();
  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(() => enrollMemberAction({ seasonId, clanId, participantEmail: email }), () => {
      toast('Membro inscrito', 'success');
      setEmail('');
    });
  }
  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end" noValidate>
      <Field id="enroll-email" label="E-mail do participante" error={errors.participantEmail}>{(p) => <input {...p} type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} disabled={disabled} />}</Field>
      <Field id="enroll-clan" label="Clã" error={errors.clanId}>
        {(p) => (
          <select {...p} className={inputCls} value={clanId} onChange={(e) => setClanId(e.target.value)} disabled={disabled}>
            <option value="">Selecione...</option>
            {clans.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
      </Field>
      <button type="submit" className={btnPrimary} disabled={pending || disabled}>{pending ? 'Inscrevendo...' : 'Inscrever'}</button>
      {formError ? <div className="sm:col-span-3"><Alert>{formError}</Alert></div> : null}
    </form>
  );
}
