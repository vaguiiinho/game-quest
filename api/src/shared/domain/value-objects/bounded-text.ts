import { ValidationError } from '../errors/domain-error';

/** Helper interno: texto trim com limites; lanca ValidationError com `code`. */
export function boundedText(
  raw: unknown,
  min: number,
  max: number,
  code: string,
  label: string,
): string {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (text.length < min || text.length > max) {
    throw new ValidationError(`${label} must have between ${min} and ${max} characters`, code);
  }
  return text;
}
