import { redirect } from 'next/navigation';

/** O proxy redireciona por papel; este fallback cobre acessos sem proxy. */
export default function HomePage(): never {
  redirect('/seasons');
}
