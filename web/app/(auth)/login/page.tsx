import { LoginForm } from '@/features/auth/AuthForms';

export const metadata = { title: 'Entrar | Game Quest' };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-4 text-center text-lg font-semibold">Entrar</h1>
      <LoginForm />
    </>
  );
}
