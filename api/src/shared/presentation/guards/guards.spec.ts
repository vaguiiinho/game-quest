import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FakeTokenService } from '../../../modules/identity/infrastructure/in-memory/fake-auth';
import type { AccountAccess, AccountSnapshot } from '../../application/ports/account-access.port';
import { ForbiddenError, UnauthorizedError } from '../../domain/errors/domain-error';
import type { UserRole } from '../../domain/roles';
import type { RequestWithAuth } from '../decorators/auth.decorators';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

function ctx(
  request: Partial<RequestWithAuth>,
  roles?: UserRole[],
  isPublic = false,
  allowDemo = false,
) {
  const context = {
    getHandler: () => 'handler',
    getClass: () => 'class',
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  const reflector = {
    getAllAndOverride: (key: string) =>
      key === 'isPublic' ? isPublic : key === 'allowDemo' ? allowDemo : roles,
  } as unknown as Reflector;
  return { context, reflector };
}

describe('JwtAuthGuard (ADR 0007)', () => {
  const tokens = new FakeTokenService();
  const accounts = new Map<string, AccountSnapshot>();
  const access: AccountAccess = { resolve: (id) => Promise.resolve(accounts.get(id) ?? null) };
  const run = (request: Partial<RequestWithAuth>, isPublic = false) => {
    const { context, reflector } = ctx(request, undefined, isPublic);
    return new JwtAuthGuard(reflector, tokens, access).canActivate(context);
  };
  const bearer = (userId: string, role: UserRole) => ({
    headers: { authorization: `Bearer ${tokens.issue({ userId, role }).accessToken}` },
  });

  beforeEach(() => accounts.clear());

  it('lets public routes through', async () => {
    await expect(run({ headers: {} }, true)).resolves.toBe(true);
  });

  it('rejects missing or invalid tokens as UNAUTHENTICATED', async () => {
    await expect(run({ headers: {} })).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
    await expect(run({ headers: { authorization: 'Bearer nope' } })).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    });
  });

  it('accepts ACTIVE accounts and takes the role from the database, not the claim', async () => {
    accounts.set('u1', { role: 'ORGANIZER', status: 'ACTIVE' });
    const request = bearer('u1', 'PARTICIPANT') as Partial<RequestWithAuth>;
    await expect(run(request)).resolves.toBe(true);
    expect(request.user).toEqual({ userId: 'u1', role: 'ORGANIZER' });
  });

  it.each(['PENDING_APPROVAL', 'DEACTIVATED'] as const)(
    '%s account => 401 ACCOUNT_INACTIVE',
    async (status) => {
      accounts.set('u1', { role: 'PARTICIPANT', status });
      await expect(run(bearer('u1', 'PARTICIPANT'))).rejects.toBeInstanceOf(UnauthorizedError);
      await expect(run(bearer('u1', 'PARTICIPANT'))).rejects.toMatchObject({
        code: 'ACCOUNT_INACTIVE',
      });
    },
  );

  it('unknown account => 401 ACCOUNT_INACTIVE', async () => {
    await expect(run(bearer('ghost', 'ADMIN'))).rejects.toMatchObject({
      code: 'ACCOUNT_INACTIVE',
    });
  });
});

describe('RolesGuard (R25)', () => {
  const run = (role: UserRole | null, required?: UserRole[], allowDemo = false) => {
    const { context, reflector } = ctx(
      role ? { user: { userId: 'u', role } } : {},
      required,
      false,
      allowDemo,
    );
    return new RolesGuard(reflector).canActivate(context);
  };

  it('allows routes without @Roles', () => {
    expect(run('PARTICIPANT')).toBe(true);
    expect(run('PARTICIPANT', [])).toBe(true);
  });

  it('ADMIN passes @Roles(ORGANIZER) and @Roles(ADMIN)', () => {
    expect(run('ADMIN', ['ORGANIZER'])).toBe(true);
    expect(run('ADMIN', ['ADMIN'])).toBe(true);
  });

  it('ORGANIZER passes ORGANIZER but not ADMIN (403 FORBIDDEN_ROLE)', () => {
    expect(run('ORGANIZER', ['ORGANIZER'])).toBe(true);
    expect(() => run('ORGANIZER', ['ADMIN'])).toThrow(ForbiddenError);
  });

  it('PARTICIPANT only satisfies PARTICIPANT; ADMIN does not satisfy PARTICIPANT', () => {
    expect(run('PARTICIPANT', ['PARTICIPANT'])).toBe(true);
    expect(() => run('PARTICIPANT', ['ORGANIZER'])).toThrow(ForbiddenError);
    expect(() => run('ADMIN', ['PARTICIPANT'])).toThrow(ForbiddenError);
  });

  describe('DEMO deny-by-default (ADR 0009/0010)', () => {
    it('@AllowDemo + @Roles(ORGANIZER) => passes; without @AllowDemo still denied', () => {
      expect(run('DEMO', ['ORGANIZER'], true)).toBe(true);
      expect(() => run('DEMO', ['ORGANIZER'])).toThrow(
        expect.objectContaining({ code: 'DEMO_ACCOUNT_RESTRICTED' }),
      );
    });
    it('@AllowDemo + @Roles(ADMIN) => 403 FORBIDDEN_ROLE', () => {
      expect(() => run('DEMO', ['ADMIN'], true)).toThrow(
        expect.objectContaining({ code: 'FORBIDDEN_ROLE' }),
      );
    });
    it('without @AllowDemo => 403 DEMO_ACCOUNT_RESTRICTED, even without @Roles', () => {
      expect(() => run('DEMO')).toThrow(ForbiddenError);
      expect(() => run('DEMO')).toThrow(
        expect.objectContaining({ code: 'DEMO_ACCOUNT_RESTRICTED' }),
      );
      expect(() => run('DEMO', ['PARTICIPANT'])).toThrow(
        expect.objectContaining({ code: 'DEMO_ACCOUNT_RESTRICTED' }),
      );
    });
    it('with @AllowDemo => passes', () => {
      expect(run('DEMO', undefined, true)).toBe(true);
    });
    it('@AllowDemo + @Roles(PARTICIPANT) => 403 FORBIDDEN_ROLE', () => {
      expect(() => run('DEMO', ['PARTICIPANT'], true)).toThrow(
        expect.objectContaining({ code: 'FORBIDDEN_ROLE' }),
      );
    });
    it('other roles are unaffected by @AllowDemo being absent', () => {
      expect(run('PARTICIPANT')).toBe(true);
      expect(run('ADMIN', ['ORGANIZER'])).toBe(true);
    });
  });

  it('rejects when there is no authenticated user', () => {
    expect(() => run(null, ['ORGANIZER'])).toThrow(ForbiddenError);
  });
});
