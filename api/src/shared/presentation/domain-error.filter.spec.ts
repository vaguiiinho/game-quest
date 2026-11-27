import type { ArgumentsHost } from '@nestjs/common';
import {
  ConflictError,
  type DomainError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../domain/errors/domain-error';
import { DomainErrorFilter } from './domain-error.filter';

function hostWithResponse() {
  const res = { status: jest.fn(), json: jest.fn() };
  res.status.mockReturnValue(res);
  const host = {
    switchToHttp: () => ({ getResponse: () => res }),
  } as unknown as ArgumentsHost;
  return { host, res };
}

describe('DomainErrorFilter', () => {
  it.each<[DomainError, number]>([
    [new ValidationError('bad'), 422],
    [new NotFoundError('SEASON_NOT_FOUND', 'nf'), 404],
    [new ForbiddenError('MEMBER_SUSPENDED', 'fb'), 403],
    [new ConflictError('SUBMISSION_NOT_PENDING', 'cf'), 409],
    [new UnauthorizedError('INVALID_CREDENTIALS', 'ua'), 401],
  ])('maps %s to HTTP %i with { code, message }', (error, status) => {
    const { host, res } = hostWithResponse();
    new DomainErrorFilter().catch(error, host);
    expect(res.status).toHaveBeenCalledWith(status);
    expect(res.json).toHaveBeenCalledWith({ code: error.code, message: error.message });
  });

  it('includes details when present', () => {
    const { host, res } = hostWithResponse();
    new DomainErrorFilter().catch(
      new ValidationError('cap', 'BONUS_EXCEEDS_CAP', { cap: 50 }),
      host,
    );
    expect(res.json).toHaveBeenCalledWith({
      code: 'BONUS_EXCEEDS_CAP',
      message: 'cap',
      details: { cap: 50 },
    });
  });
});
