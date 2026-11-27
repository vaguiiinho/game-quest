import { ValidationError } from '../errors/domain-error';
import { UniqueEntityId } from './unique-entity-id.vo';

describe('UniqueEntityId', () => {
  const valid = '6f1c7a3e-2b4d-4c8e-9a1f-0e2d3c4b5a69';

  it('generates a valid UUID v4 when no value is given', () => {
    const id = UniqueEntityId.create();
    expect(UniqueEntityId.isValid(id.value)).toBe(true);
    expect(id.value).not.toBe(UniqueEntityId.create().value);
  });

  it('restores a valid UUID v4 and normalizes to lowercase', () => {
    expect(UniqueEntityId.restore(valid).value).toBe(valid);
    expect(UniqueEntityId.create(valid.toUpperCase()).value).toBe(valid);
  });

  it.each([
    '',
    'not-a-uuid',
    '6f1c7a3e-2b4d-1c8e-9a1f-0e2d3c4b5a69', // versao 1
    '6f1c7a3e-2b4d-4c8e-7a1f-0e2d3c4b5a69', // variante invalida
    '6f1c7a3e2b4d4c8e9a1f0e2d3c4b5a69',
  ])('rejects %p with INVALID_ID', (value) => {
    expect(() => UniqueEntityId.restore(value)).toThrow(ValidationError);
    try {
      UniqueEntityId.create(value);
    } catch (error) {
      expect((error as ValidationError).code).toBe('INVALID_ID');
    }
  });

  it('compares by value', () => {
    expect(UniqueEntityId.restore(valid).equals(UniqueEntityId.restore(valid))).toBe(true);
    expect(UniqueEntityId.restore(valid).equals(UniqueEntityId.create())).toBe(false);
    expect(UniqueEntityId.restore(valid).equals(undefined)).toBe(false);
  });

  it('serializes to the raw string', () => {
    const id = UniqueEntityId.restore(valid);
    expect(id.toString()).toBe(valid);
    expect(JSON.stringify({ id })).toBe(`{"id":"${valid}"}`);
  });

  it('isValid rejects non-strings', () => {
    expect(UniqueEntityId.isValid(123)).toBe(false);
    expect(UniqueEntityId.isValid(null)).toBe(false);
  });
});
