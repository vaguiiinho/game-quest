'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { useFormStatus } from 'react-dom';
import { loginAction, registerAction } from '@/lib/actions/auth';
import type { ActionResult } from '@/lib/actions/helpers';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { btnPrimary, inputCls, linkCls } from '@/components/ui-rpg/styles';

function Submit({ idle, busy }: { idle: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`${btnPrimary} w-full`} disabled={pending}>
      {pending ? busy : idle}
    </button>
  );
}

type State = ActionResult | null;

export function LoginForm() {
  const [state, action] = useActionState<State, FormData>(loginAction, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      {state && !state.ok && !state.fieldErrors ? <Alert>{state.message}</Alert> : null}
      <Field id="email" label="E-mail" error={fe.email}>
        {(p) => <input {...p} name="email" type="email" autoComplete="email" required className={inputCls} />}
      </Field>
      <Field id="password" label="Senha" error={fe.password}>
        {(p) => <input {...p} name="password" type="password" autoComplete="current-password" required className={inputCls} />}
      </Field>
      <Submit idle="Entrar" busy="Entrando..." />
      <p className="text-center text-sm text-slate-400">
        Novo por aqui?{' '}
        <Link href="/register" className={linkCls}>
          Criar conta
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState<State, FormData>(registerAction, null);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      {state && !state.ok && !state.fieldErrors ? <Alert>{state.message}</Alert> : null}
      <Field id="name" label="Nome" error={fe.name}>
        {(p) => <input {...p} name="name" autoComplete="name" required className={inputCls} />}
      </Field>
      <Field id="email" label="E-mail" error={fe.email}>
        {(p) => <input {...p} name="email" type="email" autoComplete="email" required className={inputCls} />}
      </Field>
      <Field id="password" label="Senha" error={fe.password} help="8 a 72 caracteres, com letra e número.">
        {(p) => <input {...p} name="password" type="password" autoComplete="new-password" required className={inputCls} />}
      </Field>
      <Submit idle="Criar conta" busy="Criando..." />
      <p className="text-center text-sm text-slate-400">
        Já tem conta?{' '}
        <Link href="/login" className={linkCls}>
          Entrar
        </Link>
      </p>
    </form>
  );
}
