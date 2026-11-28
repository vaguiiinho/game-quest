import { ValidationError } from '../domain/errors/domain-error';
import { UniqueEntityId } from '../domain/value-objects/unique-entity-id.vo';

export type KeysetCursor = { at: Date; id: string };

/** Cursor opaco "keyset" (instante + id) para listagens paginadas. */
export function encodeCursor(at: Date, id: string): string {
  return Buffer.from(`${at.toISOString()}|${id}`, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string | undefined): KeysetCursor | undefined {
  if (cursor === undefined || cursor === '') return undefined;
  const [iso, id] = Buffer.from(cursor, 'base64url').toString('utf8').split('|');
  const at = new Date(iso ?? '');
  if (!iso || !id || Number.isNaN(at.getTime()) || !UniqueEntityId.isValid(id)) {
    throw new ValidationError('Invalid cursor', 'INVALID_CURSOR');
  }
  return { at, id };
}
