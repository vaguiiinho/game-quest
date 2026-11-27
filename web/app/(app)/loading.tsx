export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Carregando" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => <div key={i} className="h-32 animate-pulse rounded-md bg-slate-800 motion-reduce:animate-none" />)}
    </div>
  );
}
