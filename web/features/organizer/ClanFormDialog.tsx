'use client';
import { useState } from 'react';
import { saveClanAction } from '@/lib/actions/organizer';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { ClanBanner } from '@/components/ui-rpg/ClanBanner';
import { Modal } from '@/components/ui-rpg/Modal';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnGhost, btnPrimary, btnRpg, inputCls } from '@/components/ui-rpg/styles';
import { CrestUploadField, type CrestValue } from './CrestUploadField';
import { useRunAction } from '@/lib/hooks/useRunAction';

type Props = {
  seasonId: string;
  clan?: { clanId: string; name: string; colorHex: string; crestUrl?: string | null };
  disabled?: boolean;
  /** Conta demo não envia imagens (ADR 0010): sem campo de brasão. */
  demo?: boolean;
};

const HEX = /^#[0-9A-Fa-f]{6}$/;

export function ClanFormDialog({ seasonId, clan, disabled, demo }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(clan?.name ?? '');
  const [color, setColor] = useState(clan?.colorHex ?? '#6366F1');
  // `key` undefined = brasão inalterado; null = remover; string = novo upload (R27).
  const [crest, setCrest] = useState<CrestValue>({ key: undefined, url: clan?.crestUrl ?? null });
  const [uploading, setUploading] = useState(false);
  const { run, pending, errors, formError, errorCode } = useRunAction();
  const toast = useToast();

  function submit(e: React.SubmitEvent) {
    e.preventDefault();
    run(
      () => saveClanAction({ seasonId, clanId: clan?.clanId, name, colorHex: color, ...(crest.key !== undefined ? { crestKey: crest.key } : {}) }),
      () => {
        toast(clan ? 'Clã atualizado' : 'Clã criado', 'success');
        setOpen(false);
        if (!clan) {
          setName('');
          setCrest({ key: undefined, url: null });
        } else {
          setCrest((c) => ({ key: undefined, url: c.url }));
        }
      },
    );
  }
  const crestError = errorCode === 'CREST_NOT_UPLOADED' ? (formError ?? undefined) : undefined;
  return (
    <>
      <button type="button" className={btnRpg} disabled={disabled} onClick={() => setOpen(true)}>{clan ? 'Editar clã' : 'Novo clã'}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={clan ? 'Editar clã' : 'Novo clã'} wide>
        <form onSubmit={submit} className="grid gap-5 sm:grid-cols-[auto_1fr]" noValidate>
          <div className="flex justify-center sm:justify-start" aria-label="Prévia do escudo" role="group">
            <ClanBanner variant="shield" size="lg" name={name.trim() || 'Seu clã'} colorHex={HEX.test(color) ? color : '#64748B'} crestUrl={crest.url} />
          </div>
          <div className="space-y-4">
            <Field id={`clan-name-${clan?.clanId ?? 'new'}`} label="Nome" error={errors.name}>{(p) => <input {...p} className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
            <Field id={`clan-color-${clan?.clanId ?? 'new'}`} label="Cor (#RRGGBB)" error={errors.colorHex}>
              {(p) => (
                <div className="flex gap-2">
                  <input type="color" aria-label="Seletor de cor" value={HEX.test(color) ? color : '#000000'} onChange={(e) => setColor(e.target.value.toUpperCase())} className="h-10 w-12 rounded-md border-2 border-slate-600 bg-slate-800" />
                  <input {...p} className={`${inputCls} font-mono`} value={color} onChange={(e) => setColor(e.target.value)} />
                </div>
              )}
            </Field>
            {demo ? null : (
              <CrestUploadField seasonId={seasonId} value={crest} onChange={(next) => setCrest(next)} onBusyChange={setUploading} serverError={crestError} />
            )}
            {formError && !crestError ? <Alert>{formError}</Alert> : null}
            <div className="flex justify-end gap-2">
              <button type="button" className={btnGhost} onClick={() => setOpen(false)}>Cancelar</button>
              <button type="submit" className={btnPrimary} disabled={pending || uploading}>{pending ? 'Salvando...' : 'Salvar'}</button>
            </div>
          </div>
        </form>
      </Modal>
    </>
  );
}
