import type { AccountStatusName, UserRole } from '../../../../shared/domain/roles';

export type UserSummary = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: AccountStatusName;
  rank: string;
  avatarConfigJson: string;
};

/** Consulta de usuarios (modulo identity) vista pelo modulo seasons. */
export interface UserDirectory {
  findById(id: string): Promise<UserSummary | null>;
  findByEmail(email: string): Promise<UserSummary | null>;
  findManyByIds(ids: string[]): Promise<UserSummary[]>;
}

export const USER_DIRECTORY = Symbol('UserDirectory');
