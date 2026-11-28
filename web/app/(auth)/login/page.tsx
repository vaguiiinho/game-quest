import { LoginForm } from '@/features/auth/AuthForms';

export const metadata = { title: 'Entrar | Game Quest' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams;
  return (
    <>
      <h1 className="mb-4 text-center text-lg font-semibold">Entrar</h1>
      <LoginForm inactive={reason === 'inactive'} />
    </>
  );
}
