import { canOrganize, isDemo, isUserRole, roleSatisfies, type UserRole } from './roles';

describe('roles (R25/R33)', () => {
  const matrix: [UserRole, UserRole, boolean][] = [
    ['ADMIN', 'ADMIN', true],
    ['ADMIN', 'ORGANIZER', true],
    ['ADMIN', 'PARTICIPANT', false],
    ['ORGANIZER', 'ADMIN', false],
    ['ORGANIZER', 'ORGANIZER', true],
    ['ORGANIZER', 'PARTICIPANT', false],
    ['PARTICIPANT', 'ADMIN', false],
    ['PARTICIPANT', 'ORGANIZER', false],
    ['PARTICIPANT', 'PARTICIPANT', true],
    ['DEMO', 'ADMIN', false],
    ['DEMO', 'ORGANIZER', true],
    ['DEMO', 'PARTICIPANT', false],
    ['DEMO', 'DEMO', true],
    ['ADMIN', 'DEMO', false],
    ['ORGANIZER', 'DEMO', false],
    ['PARTICIPANT', 'DEMO', false],
  ];

  it.each(matrix)('roleSatisfies(%s, %s) = %s', (actual, required, expected) => {
    expect(roleSatisfies(actual, required)).toBe(expected);
  });

  it('canOrganize: ADMIN, ORGANIZER e DEMO sim, PARTICIPANT nao', () => {
    expect(canOrganize('ADMIN')).toBe(true);
    expect(canOrganize('ORGANIZER')).toBe(true);
    expect(canOrganize('PARTICIPANT')).toBe(false);
    expect(canOrganize('DEMO')).toBe(true);
  });

  it('isUserRole valida os quatro papeis', () => {
    expect(['ADMIN', 'ORGANIZER', 'PARTICIPANT', 'DEMO'].every(isUserRole)).toBe(true);
    expect(isUserRole('ROOT')).toBe(false);
    expect(isUserRole(undefined)).toBe(false);
    expect(isDemo('DEMO')).toBe(true);
    expect(isDemo('ADMIN')).toBe(false);
  });
});
