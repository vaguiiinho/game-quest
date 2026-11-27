import { ValidationError } from './errors/domain-error';

/** Converte string ISO 8601 em Date; lanca `INVALID_DATE` se invalida. */
export function parseIsoDate(value: unknown, label: string): Date {
  const date = typeof value === 'string' ? new Date(value) : new Date(Number.NaN);
  if (
    typeof value !== 'string' ||
    Number.isNaN(date.getTime()) ||
    !/^\d{4}-\d{2}-\d{2}/.test(value)
  ) {
    throw new ValidationError(`${label} must be an ISO 8601 date`, 'INVALID_DATE');
  }
  return date;
}
