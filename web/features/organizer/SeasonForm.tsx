'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createSeasonAction, updateSeasonAction } from '@/lib/actions/organizer';
import type { Season } from '@/lib/api/types';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnPrimary, inputCls, panelCls } from '@/components/ui-rpg/styles';
import { useRunAction } from '@/lib/hooks/useRunAction';

const toLocal = (iso?: string) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
const toIso = (local: string) => (local ? new Date(local).toISOString() : '');
const ZONES = ['America/Sao_Paulo', 'America/Manaus', 'America/Fortaleza', 'America/Cuiaba', 'America/Rio_Branco', 'UTC'];

export function SeasonForm({ season }: { season?: Season }) {
  const router = useRouter();
  const toast = useToast();
  const { run, pending, errors, formError } = useRunAction();
  const r = season?.rules;
  const [v, setV] = useState({
    name: season?.name ?? '',
    startsAt: toLocal(season?.startsAt),
    endsAt: toLocal(season?.endsAt),
    latePenaltyPercent: String(r?.latePenaltyPercent ?? 20),
    maxBonusPercent: String(r?.maxBonusPercent ?? 50),
    maxBonusXp: r?.maxBonusXp != null ? String(r.maxBonusXp) : '',
    clanFullBonusXp: String(r?.clanFullBonusXp ?? 100),
    recognitionTokenXp: String(r?.recognitionTokenXp ?? 25),
    timezone: r?.timezone ?? 'America/Sao_Paulo',
  });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));
  const closed = season?.status === 'CLOSED';

  function submit(e: React.SubmitEvent) {
    e.preventDefault();
    const input = { ...v, startsAt: toIso(v.startsAt), endsAt: toIso(v.endsAt) };
    if (season) run(() => updateSeasonAction(season.seasonId, input), () => toast('Temporada atualizada', 'success'));
    else
      run(
        () => createSeasonAction(input),
        (d) => router.push(d?.seasonId ? `/organizer/seasons/${d.seasonId}` : '/organizer/seasons'),
      );
  }

  const num = (id: keyof typeof v, label: string, help: string) => (
    <Field id={id} label={label} help={help} error={errors[id]}>
      {(p) => <input {...p} type="number" min={0} className={inputCls} value={v[id]} onChange={set(id)} disabled={closed} />}
    </Field>
  );

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <fieldset className={`${panelCls} space-y-4`} disabled={closed}>
        <legend className="px-1 font-display text-amber-300">Dados</legend>
        <Field id="name" label="Nome" error={errors.name}>{(p) => <input {...p} className={inputCls} value={v.name} onChange={set('name')} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="startsAt" label="Início" error={errors.startsAt}>{(p) => <input {...p} type="datetime-local" className={inputCls} value={v.startsAt} onChange={set('startsAt')} />}</Field>
          <Field id="endsAt" label="Fim" error={errors.endsAt}>{(p) => <input {...p} type="datetime-local" className={inputCls} value={v.endsAt} onChange={set('endsAt')} />}</Field>
        </div>
      </fieldset>
      <fieldset className={`${panelCls} grid gap-4 sm:grid-cols-2`} disabled={closed}>
        <legend className="px-1 font-display text-amber-300">Regras</legend>
        {num('latePenaltyPercent', 'Penalidade de atraso (%)', 'Padrão 20. Incide só no XP base.')}
        {num('maxBonusPercent', 'Bônus máximo (% do XP base)', 'Padrão 50.')}
        {num('maxBonusXp', 'Bônus máximo (XP, opcional)', 'Vazio = sem teto em XP.')}
        {num('clanFullBonusXp', 'Bônus de clã completo (XP)', 'Padrão 100.')}
        {num('recognitionTokenXp', 'Token de reconhecimento (XP)', 'Padrão 25.')}
        <Field id="timezone" label="Fuso horário" help="Define a virada semanal. Padrão America/Sao_Paulo." error={errors.timezone}>
          {(p) => (
            <select {...p} className={inputCls} value={v.timezone} onChange={set('timezone')}>
              {(ZONES.includes(v.timezone) ? ZONES : [v.timezone, ...ZONES]).map((z) => <option key={z}>{z}</option>)}
            </select>
          )}
        </Field>
      </fieldset>
      {formError ? <Alert>{formError}</Alert> : null}
      {!closed ? <button type="submit" className={btnPrimary} disabled={pending}>{pending ? 'Salvando...' : season ? 'Salvar alterações' : 'Criar temporada'}</button> : null}
    </form>
  );
}
