'use client';
import { useState } from 'react';
import { Modal } from '@/components/ui-rpg/Modal';
import { btnGhost } from '@/components/ui-rpg/styles';

const isPdf = (url: string) => /\.pdf(\?|$)/i.test(url);

export function EvidenceViewer({ urls, author }: { urls: string[]; author: string }) {
  const [index, setIndex] = useState<number | null>(null);
  if (urls.length === 0) return <p className="text-sm text-slate-400">Nenhuma evidência anexada.</p>;
  const current = index != null ? urls[index] : undefined;
  return (
    <section aria-label="Evidências">
      <h3 className="mb-2 text-sm font-semibold">Evidências ({urls.length})</h3>
      <ul className="grid grid-cols-3 gap-2">
        {urls.map((url, i) => (
          <li key={url}>
            {isPdf(url) ? (
              <a href={url} target="_blank" rel="noreferrer" className="flex h-20 items-center justify-center rounded-md border-2 border-slate-600 text-sm text-indigo-300">
                PDF {i + 1}
              </a>
            ) : (
              <button type="button" onClick={() => setIndex(i)} className="block h-20 w-full overflow-hidden rounded-md border-2 border-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400" aria-label={`Abrir evidência ${i + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`Evidência ${i + 1} de ${author}`} className="h-full w-full object-cover" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <Modal open={current != null} onClose={() => setIndex(null)} title={`Evidência ${(index ?? 0) + 1} de ${urls.length}`} wide>
        {current ? (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current} alt={`Evidência ${(index ?? 0) + 1} de ${author}`} className="max-h-[60dvh] w-full object-contain" />
            <div className="flex justify-between">
              <button type="button" className={btnGhost} disabled={(index ?? 0) === 0} onClick={() => setIndex((i) => Math.max(0, (i ?? 0) - 1))}>Anterior</button>
              <button type="button" className={btnGhost} disabled={(index ?? 0) >= urls.length - 1} onClick={() => setIndex((i) => Math.min(urls.length - 1, (i ?? 0) + 1))}>Próxima</button>
            </div>
          </div>
        ) : null}
      </Modal>
    </section>
  );
}
