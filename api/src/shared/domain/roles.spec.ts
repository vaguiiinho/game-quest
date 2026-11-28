import { canOrganize, isUserRole, roleSatisfies, type UserRole } from './roles';

describe('roles (R25)', () => {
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
  ];

  it.each(matrix)('roleSatisfies(%s, %s) = %s', (actual, required, expected) => {
    expect(roleSatisfies(actual, required)).toBe(expected);
  });

  it('canOrganize: ADMIN e ORGANIZER sim, PARTICIPANT nao', () => {
    expect(canOrganize('ADMIN')).toBe(true);
    expect(canOrganize('ORGANIZER')).toBe(true);
    expect(canOrganize('PARTICIPANT')).toBe(false);
  });

  it('isUserRole valida os tres papeis', () => {
    expect(['ADMIN', 'ORGANIZER', 'PARTICIPANT'].every(isUserRole)).toBe(true);
    expect(isUserRole('ROOT')).toBe(false);
    expect(isUserRole(undefined)).toBe(false);
  });
});
