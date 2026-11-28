'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { requestCrestUploadAction } from '@/lib/actions/organizer';
import { CREST_MAX_BYTES, type CrestContentType } from '@/lib/api/types';
import { messageForCode } from '@/lib/errors/messages';
import { putFile } from '@/lib/upload';
import { btnGhost, btnRpg } from '@/components/ui-rpg/styles';

export type CrestValue = { key?: string | null; url?: string | null };
type Props = {
  seasonId: string;
  value: CrestValue;
  onChange: (next: { key: string | null; url: string | null }) => void;
  onBusyChange?: (busy: boolean) => void;
  /** Erro vindo do servidor ao salvar o clã (ex.: CREST_NOT_UPLOADED). */
  serverError?: string;
};

const ALLOWED: CrestContentType[] = ['image/png', 'image/jpeg', 'image/webp'];

/** Validação local antes do upload (R27): tipo e tamanho. */
export function validateCrestFile(file: { type: string; size: number }): string | null {
  if (!ALLOWED.includes(file.type as CrestContentType)) return messageForCode('INVALID_CREST_TYPE');
  if (file.size > CREST_MAX_BYTES) return messageForCode('CREST_TOO_LARGE');
  return null;
}

type Status = 'idle' | 'uploading' | 'done' | 'error';

/** Upload presigned do brasão: `idle | uploading | done | error`, com cancelar, retry e região `aria-live`. */
export function CrestUploadField({ seasonId, value, onChange, onBusyChange, serverError }: Props) {
  const inputId = useId();
  const helpId = `${inputId}-help`;
  const [status, setStatus] = useState<Status>(value.key ? 'done' : 'idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const lastFile = useRef<File | null>(null);
  const [retryable, setRetryable] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => () => abort.current?.abort(), []);

  function setBusy(next: Status) {
    setStatus(next);
    onBusyChange?.(next === 'uploading');
  }

  async function start(file: File) {
    const invalid = validateCrestFile(file);
    if (invalid) {
      setError(invalid);
      setBusy('error');
      return;
    }
    lastFile.current = file;
    setRetryable(true);
    setError(null);
    setProgress(0);
    setBusy('uploading');
    const ctrl = new AbortController();
    abort.current = ctrl;
    const req = await requestCrestUploadAction({ seasonId, contentType: file.type, size: file.size });
    if (ctrl.signal.aborted) return;
    if (!req.ok || !req.data) {
      setError(req.message ?? messageForCode(req.code));
      setBusy('error');
      return;
    }
    try {
      await putFile(req.data.uploadUrl, file, setProgress, ctrl.signal);
    } catch (e) {
      if ((e as { name?: string }).name === 'AbortError') return;
      setError('Falha de rede ao enviar o brasão.');
      setBusy('error');
      return;
    }
    setBusy('done');
    onChange({ key: req.data.objectKey, url: URL.createObjectURL(file) });
  }

  function cancel() {
    abort.current?.abort();
    setBusy('idle');
  }

  function remove() {
    lastFile.current = null;
    setRetryable(false);
    setError(null);
    setBusy('idle');
    onChange({ key: null, url: null });
  }

  const hasCrest = status === 'done' || (status === 'idle' && !!value.url);
  const live =
    status === 'uploading' ? `Enviando brasão, ${progress}%` : status === 'done' ? 'Brasão enviado' : status === 'error' ? `Erro: ${error}` : '';

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-slate-200">Brasão</p>
      <input
        ref={input}
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-describedby={helpId}
        disabled={status === 'uploading'}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void start(f);
          e.target.value = '';
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label
          htmlFor={inputId}
          className={`${btnRpg} cursor-pointer ${status === 'uploading' ? 'pointer-events-none opacity-50' : ''} has-[:focus-visible]:ring-2`}
        >
          {hasCrest ? 'Trocar brasão' : 'Escolher brasão'}
        </label>
        {status === 'uploading' ? (
          <button type="button" className={btnGhost} onClick={cancel}>Cancelar envio</button>
        ) : null}
        {hasCrest ? (
          <button type="button" className={btnGhost} onClick={remove}>Remover brasão</button>
        ) : null}
      </div>
      <p id={helpId} className="text-xs text-slate-400">PNG, JPG ou WebP, até 2 MB.</p>
      {status === 'uploading' ? (
        <div role="progressbar" aria-label="Envio do brasão" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full bg-gold-400 transition-[width] motion-reduce:transition-none" style={{ width: `${progress}%` }} />
        </div>
      ) : null}
      {status === 'done' ? <p className="text-sm text-emerald-300">Brasão enviado. Salve o clã para aplicar.</p> : null}
      {status === 'error' && error ? (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-rose-300">
          {error}
          {retryable ? (
            <button type="button" className={btnGhost} onClick={() => lastFile.current && void start(lastFile.current)}>Tentar de novo</button>
          ) : null}
        </p>
      ) : null}
      {serverError ? <p role="alert" className="text-sm text-rose-300">{serverError}</p> : null}
      <p aria-live="polite" className="sr-only">{live}</p>
    </div>
  );
}
