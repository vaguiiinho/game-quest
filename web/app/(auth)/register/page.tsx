import { RegisterForm } from '@/features/auth/AuthForms';

export const metadata = { title: 'Criar conta | Game Quest' };

export default function RegisterPage() {
  return (
    <>
      <h1 className="mb-4 text-center text-lg font-semibold">Criar conta</h1>
      <RegisterForm />
    </>
  );
}
