/** Skeleton do editor de avatar (carta 4:5, abas e grade de itens). Sem shimmer em reduced motion. */
export default function Loading() {
  return (
    <div aria-busy="true" className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <p className="sr-only" role="status">Carregando itens do avatar</p>
      <div className="mx-auto aspect-[4/5] w-[200px] rounded-xl bg-slate-800 motion-safe:animate-pulse lg:w-[280px]" />
      <div className="space-y-4">
        <div className="flex gap-2">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="h-10 w-24 rounded-md bg-slate-800 motion-safe:animate-pulse" />)}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 12 }, (_, i) => <div key={i} className="h-[88px] rounded-md bg-slate-800 motion-safe:animate-pulse" />)}
        </div>
      </div>
    </div>
  );
}
