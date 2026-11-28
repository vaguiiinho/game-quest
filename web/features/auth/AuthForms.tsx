'use client';
import { motion, useReducedMotion } from 'framer-motion';
import Link from 'next/link';
import { useActionState, useEffect, useRef } from 'react';
import { useFormStatus } from 'react-dom';
import { loginAction, registerAction } from '@/lib/actions/auth';
import type { ActionResult } from '@/lib/actions/helpers';
import { Alert, Field } from '@/components/ui-rpg/Field';
import { btnPrimary, btnRpg, inputCls, linkCls } from '@/components/ui-rpg/styles';
import { DURATION, EASE_OUT } from '@/lib/motion';
import { AuthNotice } from './AuthNotice';

function Submit({ idle, busy }: { idle: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`${btnPrimary} w-full`} disabled={pending} aria-busy={pending}>
      {pending ? (
        <>
          <span aria-hidden="true" className="inline-block h-4 w-4 rounded-full border-2 border-slate-950 border-t-transparent motion-safe:animate-spin" />
          {busy}
        </>
      ) : (
        idle
      )}
    </button>
  );
}

type State = ActionResult | null;

/** Alerta do login: pendente (âmbar), desativada (rosa) e erro genérico; nunca revela status com senha errada. */
export function LoginNotice({ state, noteRef }: { state: State; noteRef?: React.Ref<HTMLDivElement> }) {
  if (!state || state.ok || state.fieldErrors) return null;
  if (state.code === 'ACCOUNT_PENDING_APPROVAL') {
    return (
      <AuthNotice tone="pending" title="Conta aguardando aprovação" noteRef={noteRef}>
        Um administrador precisa liberar seu acesso. Tente novamente mais tarde.
      </AuthNotice>
    );
  }
  if (state.code === 'ACCOUNT_DEACTIVATED') {
    return <AuthNotice tone="deactivated" title={state.message ?? 'Conta desativada. Fale com o administrador.'} noteRef={noteRef} />;
  }
  return (
    <div ref={noteRef} tabIndex={-1} className="focus-visible:outline-none">
      <Alert>{state.message}</Alert>
    </div>
  );
}

export function LoginForm({ inactive = false }: { inactive?: boolean }) {
  const [state, action] = useActionState<State, FormData>(loginAction, null);
  const fe = state?.fieldErrors ?? {};
  const noteRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state && !state.ok && !state.fieldErrors) noteRef.current?.focus();
  }, [state]);
  return (
    <form action={action} className="space-y-4" noValidate>
      {inactive ? <AuthNotice tone="info" title="Sua sessão foi encerrada: conta inativa." /> : null}
      <LoginNotice state={state} noteRef={noteRef} />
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

function RegisterSuccess() {
  const reduce = useReducedMotion();
  const titleRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    titleRef.current?.focus();
  }, []);
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: DURATION.base, ease: EASE_OUT }}
      className="space-y-4"
    >
      <AuthNotice tone="success" title="Cadastro enviado!" titleRef={titleRef}>
        Sua conta aguarda aprovação de um administrador.
      </AuthNotice>
      <Link href="/login" className={`${btnRpg} w-full`}>
        Ir para o login
      </Link>
    </motion.div>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState<State, FormData>(registerAction, null);
  const fe = state?.fieldErrors ?? {};
  if (state?.ok) return <RegisterSuccess />;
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
