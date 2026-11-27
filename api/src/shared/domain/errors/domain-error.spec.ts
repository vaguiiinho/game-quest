import {
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from './domain-error';

describe('DomainError hierarchy', () => {
  it.each([
    [new ValidationError('invalid'), 'VALIDATION', 'VALIDATION_ERROR', 'ValidationError'],
    [new NotFoundError('SEASON_NOT_FOUND', 'x'), 'NOT_FOUND', 'SEASON_NOT_FOUND', 'NotFoundError'],
    [
      new ForbiddenError('NOT_WEEKLY_LEADER', 'x'),
      'FORBIDDEN',
      'NOT_WEEKLY_LEADER',
      'ForbiddenError',
    ],
    [new ConflictError('ALREADY_SUBMITTED', 'x'), 'CONFLICT', 'ALREADY_SUBMITTED', 'ConflictError'],
    [
      new UnauthorizedError('INVALID_CREDENTIALS', 'x'),
      'UNAUTHORIZED',
      'INVALID_CREDENTIALS',
      'UnauthorizedError',
    ],
  ])('%s exposes category, code and name', (error, category, code, name) => {
    expect(error).toBeInstanceOf(DomainError);
    expect(error).toBeInstanceOf(Error);
    expect(error.category).toBe(category);
    expect(error.code).toBe(code);
    expect(error.name).toBe(name);
  });

  it('accepts custom code and details on ValidationError', () => {
    const error = new ValidationError('too long', 'REASON_TOO_LONG', { max: 500 });
    expect(error.code).toBe('REASON_TOO_LONG');
    expect(error.details).toEqual({ max: 500 });
    expect(error.message).toBe('too long');
  });
});
