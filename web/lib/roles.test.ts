import { canOrganize, homeForRole, isAdmin, isUserRole } from './roles';

describe('roles', () => {
  it('follows the R25 matrix', () => {
    expect(canOrganize('ADMIN')).toBe(true);
    expect(canOrganize('ORGANIZER')).toBe(true);
    expect(canOrganize('PARTICIPANT')).toBe(false);
    expect(canOrganize(undefined)).toBe(false);
    expect(isAdmin('ADMIN')).toBe(true);
    expect(isAdmin('ORGANIZER')).toBe(false);
  });
  it('picks the home by role', () => {
    expect(homeForRole('ADMIN')).toBe('/organizer/seasons');
    expect(homeForRole('ORGANIZER')).toBe('/organizer/seasons');
    expect(homeForRole('PARTICIPANT')).toBe('/seasons');
  });
  it('validates role values', () => {
    expect(isUserRole('ADMIN')).toBe(true);
    expect(isUserRole('ROOT')).toBe(false);
  });
});
