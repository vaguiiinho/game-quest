'use client';
import { useState } from 'react';
import { publishQuestAction, saveQuestAction } from '@/lib/actions/organizer';
import type { QuestScope } from '@/lib/api/types';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { Modal } from '@/components/ui-rpg/Modal';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnGhost, btnPrimary, btnRpg, inputCls } from '@/components/ui-rpg/styles';
import { useRunAction } from '@/lib/hooks/useRunAction';

type QuestInit = { questId: string; scope: QuestScope; title: string; description: string; baseXp: number; deadline: string; allowLate: boolean; requiresEvidence: boolean; maxBonusPercent?: number | null; maxBonusXp?: number | null };
const toLocal = (iso?: string) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');

export function QuestFormDialog({ seasonId, quest }: { seasonId: string; quest?: QuestInit }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({
    scope: quest?.scope ?? ('INDIVIDUAL_GLOBAL' as QuestScope),
    title: quest?.title ?? '',
    description: quest?.description ?? '',
    baseXp: String(quest?.baseXp ?? 100),
    deadline: toLocal(quest?.deadline),
    allowLate: quest?.allowLate ?? false,
    requiresEvidence: quest?.requiresEvidence ?? false,
    maxBonusPercent: quest?.maxBonusPercent != null ? String(quest.maxBonusPercent) : '',
    maxBonusXp: quest?.maxBonusXp != null ? String(quest.maxBonusXp) : '',
  });
  const { run, pending, errors, formError } = useRunAction();
  const toast = useToast();
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));
  const sfx = quest?.questId ?? 'new';

  function submit(e: React.SubmitEvent) {
    e.preventDefault();
    run(() => saveQuestAction({ ...v, seasonId, questId: quest?.questId, deadline: v.deadline ? new Date(v.deadline).toISOString() : '' }), () => {
      toast(quest ? 'Missão atualizada' : 'Missão criada', 'success');
      setOpen(false);
    });
  }

  return (
    <>
      <button type="button" className={btnRpg} onClick={() => setOpen(true)}>{quest ? 'Editar' : 'Nova missão'}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={quest ? 'Editar missão' : 'Nova missão'} wide>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <fieldset className="space-y-1">
            <legend className="text-sm font-medium">Escopo</legend>
            {(['INDIVIDUAL_GLOBAL', 'CLAN_COLLECTIVE'] as const).map((s) => (
              <label key={s} className="mr-4 inline-flex min-h-10 items-center gap-2 text-sm">
                <input type="radio" name={`scope-${sfx}`} checked={v.scope === s} onChange={() => setV((x) => ({ ...x, scope: s }))} />
                {s === 'INDIVIDUAL_GLOBAL' ? 'Individual (global)' : 'Coletiva (clã)'}
              </label>
            ))}
          </fieldset>
          <Field id={`q-title-${sfx}`} label="Título" error={errors.title}>{(p) => <input {...p} className={inputCls} value={v.title} onChange={set('title')} />}</Field>
          <Field id={`q-desc-${sfx}`} label="Descrição" error={errors.description}>{(p) => <textarea {...p} rows={4} className={inputCls} value={v.description} onChange={set('description')} />}</Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={`q-xp-${sfx}`} label="XP base" error={errors.baseXp}>{(p) => <input {...p} type="number" min={1} className={inputCls} value={v.baseXp} onChange={set('baseXp')} />}</Field>
            <Field id={`q-deadline-${sfx}`} label="Prazo" error={errors.deadline}>{(p) => <input {...p} type="datetime-local" className={inputCls} value={v.deadline} onChange={set('deadline')} />}</Field>
            <Field id={`q-bp-${sfx}`} label="Bônus máx. (%)" help="Vazio = regra da temporada" error={errors.maxBonusPercent}>{(p) => <input {...p} type="number" min={0} max={100} className={inputCls} value={v.maxBonusPercent} onChange={set('maxBonusPercent')} />}</Field>
            <Field id={`q-bx-${sfx}`} label="Bônus máx. (XP)" help="Vazio = regra da temporada" error={errors.maxBonusXp}>{(p) => <input {...p} type="number" min={0} className={inputCls} value={v.maxBonusXp} onChange={set('maxBonusXp')} />}</Field>
          </div>
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={v.allowLate} onChange={(e) => setV((x) => ({ ...x, allowLate: e.target.checked }))} /> Permite atraso</label>
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={v.requiresEvidence} onChange={(e) => setV((x) => ({ ...x, requiresEvidence: e.target.checked }))} /> Exige evidência</label>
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

export function PublishQuestButton({ seasonId, questId }: { seasonId: string; questId: string }) {
  const [open, setOpen] = useState(false);
  const { run, pending, formError } = useRunAction();
  const toast = useToast();
  return (
    <>
      <button type="button" className={btnPrimary} onClick={() => setOpen(true)}>Publicar</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Publicar missão">
        <p className="mb-4 text-sm">Após publicada, a missão não pode ser editada.</p>
        {formError ? <Alert>{formError}</Alert> : null}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancelar</button>
          <button type="button" className={btnPrimary} disabled={pending} onClick={() => run(() => publishQuestAction(seasonId, questId), () => { toast('Missão publicada', 'success'); setOpen(false); })}>Publicar</button>
        </div>
      </Modal>
    </>
  );
}
