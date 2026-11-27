/**
 * Erro de dominio base. `code` e estavel e exposto na API (`{ code, message }`).
 * A categoria (subclasse) define o status HTTP no DomainErrorFilter (presentation).
 */
export abstract class DomainError extends Error {
  abstract readonly category: DomainErrorCategory;

  protected constructor(
    readonly code: string,
    message: string,
    readonly details?: Readonly<Record<string, unknown>>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export type DomainErrorCategory =
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'UNAUTHORIZED';

/** Regra de VO/entrada invalida -> 422. Default code `VALIDATION_ERROR`. */
export class ValidationError extends DomainError {
  readonly category = 'VALIDATION' as const;
  constructor(message: string, code = 'VALIDATION_ERROR', details?: Record<string, unknown>) {
    super(code, message, details);
  }
}

/** Recurso inexistente -> 404 (ex.: `SEASON_NOT_FOUND`). */
export class NotFoundError extends DomainError {
  readonly category = 'NOT_FOUND' as const;
  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(code, message, details);
  }
}

/** Ator sem permissao/estado para a acao -> 403 (ex.: `FORBIDDEN_SEASON_SCOPE`, `NOT_WEEKLY_LEADER`, `MEMBER_SUSPENDED`). */
export class ForbiddenError extends DomainError {
  readonly category = 'FORBIDDEN' as const;
  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(code, message, details);
  }
}

/** Conflito de estado -> 409 (ex.: `SUBMISSION_NOT_PENDING`, `ALREADY_SUBMITTED`). */
export class ConflictError extends DomainError {
  readonly category = 'CONFLICT' as const;
  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(code, message, details);
  }
}

/** Falha de autenticacao -> 401 (ex.: `INVALID_CREDENTIALS`). */
export class UnauthorizedError extends DomainError {
  readonly category = 'UNAUTHORIZED' as const;
  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(code, message, details);
  }
}
