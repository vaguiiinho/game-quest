'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { requestEvidenceUploadAction, submitQuestAction } from '@/lib/actions/gameplay';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { useToast } from '@/components/ui-rpg/Toast';
import { btnGhost, btnPrimary, inputCls } from '@/components/ui-rpg/styles';
import { messageForCode } from '@/lib/errors/messages';

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_SIZE = 10 * 1024 * 1024;

type Item = {
  uid: number;
  file: File;
  status: 'uploading' | 'done' | 'error';
  progress: number;
  objectKey?: string;
  error?: string;
};

export function validateEvidenceFile(file: { type: string; size: number }): string | null {
  if (!ALLOWED.includes(file.type)) return messageForCode('INVALID_EVIDENCE_TYPE');
  if (file.size > MAX_SIZE) return messageForCode('EVIDENCE_TOO_LARGE');
  return null;
}

/** PUT direto ao storage com progresso (XHR, pois fetch não expõe upload progress). */
function putFile(url: string, file: File, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`HTTP ${xhr.status}`)));
    xhr.onerror = () => reject(new Error('network'));
    xhr.send(file);
  });
}

type Props = { seasonId: string; questId: string; requiresEvidence: boolean };

export function SubmissionForm({ seasonId, questId, requiresEvidence }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [text, setText] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const uid = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const patch = (id: number, p: Partial<Item>) => setItems((l) => l.map((i) => (i.uid === id ? { ...i, ...p } : i)));

  async function upload(item: Item) {
    patch(item.uid, { status: 'uploading', progress: 0, error: undefined });
    const req = await requestEvidenceUploadAction({ questId, contentType: item.file.type, size: item.file.size });
    if (!req.ok || !req.data) return patch(item.uid, { status: 'error', error: req.message ?? messageForCode(req.code) });
    try {
      await putFile(req.data.uploadUrl, item.file, (progress) => patch(item.uid, { progress }));
      patch(item.uid, { status: 'done', progress: 100, objectKey: req.data.objectKey });
    } catch {
      patch(item.uid, { status: 'error', error: 'Falha no envio do arquivo.' });
    }
  }

  function addFiles(files: FileList | null) {
    if (!files) return;
    const next: Item[] = [];
    const rejected: string[] = [];
    for (const file of Array.from(files)) {
      const err = validateEvidenceFile(file);
      if (err) rejected.push(`${file.name}: ${err}`);
      else next.push({ uid: ++uid.current, file, status: 'uploading', progress: 0 });
    }
    setErrors((e) => ({ ...e, evidenceKeys: rejected.join(' ') }));
    setItems((l) => [...l, ...next]);
    next.forEach((i) => void upload(i));
    if (inputRef.current) inputRef.current.value = '';
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const keys = items.filter((i) => i.status === 'done' && i.objectKey).map((i) => i.objectKey!);
    if (items.some((i) => i.status === 'uploading')) return setErrors({ evidenceKeys: 'Aguarde o fim dos uploads.' });
    if (requiresEvidence && keys.length === 0) return setErrors({ evidenceKeys: messageForCode('EVIDENCE_REQUIRED') });
    setErrors({});
    start(async () => {
      const res = await submitQuestAction({ seasonId, questId, text, evidenceKeys: keys });
      if (res.ok) {
        toast('Entrega enviada! Pendente de avaliação.', 'success');
        router.refresh();
        return;
      }
      if (res.fieldErrors) setErrors(res.fieldErrors);
      else if (res.code === 'EVIDENCE_REQUIRED' || res.code?.startsWith('INVALID_EVIDENCE') || res.code === 'EVIDENCE_TOO_LARGE') setErrors({ evidenceKeys: res.message ?? '' });
      else setFormError(res.message ?? messageForCode(res.code));
    });
  }

  const busy = pending || items.some((i) => i.status === 'uploading');

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field id="sub-text" label="Texto da entrega" help={`${text.length}/5000`} error={errors.text}>
        {(p) => <textarea {...p} rows={5} maxLength={5000} className={inputCls} value={text} onChange={(e) => setText(e.target.value)} />}
      </Field>
      <Field id="sub-files" label={`Evidências (JPG, PNG, WEBP ou PDF, até 10 MB)${requiresEvidence ? ' — obrigatório' : ''}`} error={errors.evidenceKeys}>
        {(p) => (
          <input {...p} ref={inputRef} type="file" multiple accept={ALLOWED.join(',')} onChange={(e) => addFiles(e.target.files)} className={inputCls} />
        )}
      </Field>
      <ul className="space-y-2" aria-live="polite">
        {items.map((i) => (
          <li key={i.uid} className="flex items-center justify-between gap-2 rounded-md border border-slate-600 px-3 py-2 text-sm">
            <span className="truncate">
              {i.file.name} <span className="text-slate-400">({(i.file.size / 1024).toFixed(0)} KB)</span>
            </span>
            <span className="flex items-center gap-2">
              {i.status === 'uploading' ? <span>Enviando {i.progress}%</span> : null}
              {i.status === 'done' ? <span className="text-emerald-300">Enviado</span> : null}
              {i.status === 'error' ? (
                <>
                  <span className="text-rose-300">{i.error}</span>
                  <button type="button" className={btnGhost} onClick={() => void upload(i)}>Tentar de novo</button>
                </>
              ) : null}
              <button type="button" className={btnGhost} onClick={() => setItems((l) => l.filter((x) => x.uid !== i.uid))} aria-label={`Remover ${i.file.name}`}>
                Remover
              </button>
            </span>
          </li>
        ))}
      </ul>
      {formError ? <Alert>{formError}</Alert> : null}
      <button type="submit" className={btnPrimary} disabled={busy}>
        {pending ? 'Enviando...' : 'Enviar entrega'}
      </button>
    </form>
  );
}
