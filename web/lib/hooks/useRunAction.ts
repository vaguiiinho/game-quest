'use client';
import { useState, useTransition } from 'react';
import type { ActionResult } from '@/lib/actions/helpers';
import type { FieldErrors } from '@/lib/schemas';

/** Executa uma Server Action em transição, expondo erros de campo e erro geral. */
export function useRunAction() {
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [details, setDetails] = useState<unknown>(null);

  function run<T>(fn: () => Promise<ActionResult<T>>, onOk?: (data: T | undefined) => void) {
    setErrors({});
    setFormError(null);
    setErrorCode(null);
    setDetails(null);
    start(async () => {
      const res = await fn();
      if (res.ok) onOk?.(res.data);
      else if (res.fieldErrors) setErrors(res.fieldErrors);
      else {
        setFormError(res.message ?? null);
        setErrorCode(res.code ?? null);
        setDetails(res.details ?? null);
      }
    });
  }
  const reset = () => {
    setErrors({});
    setFormError(null);
    setErrorCode(null);
    setDetails(null);
  };
  return { run, pending, errors, formError, errorCode, details, reset };
}
