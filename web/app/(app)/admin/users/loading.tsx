export default function UsersLoading() {
  return (
    <div aria-busy="true" aria-label="Carregando usuários" className="space-y-2">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-12 animate-pulse rounded-md bg-slate-800 motion-reduce:animate-none" />
      ))}
    </div>
  );
}
