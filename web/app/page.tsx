import { redirect } from 'next/navigation';

/** O proxy já manda autenticados para `/home` (e anônimos para `/login`); este fallback cobre acessos sem proxy. */
export default function RootPage(): never {
  redirect('/home');
}
