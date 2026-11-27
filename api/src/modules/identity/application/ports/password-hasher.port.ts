import type { PasswordHash } from '../../domain/password-hash.vo';
import type { PlainPassword } from '../../domain/plain-password.vo';

export interface PasswordHasher {
  hash(plain: PlainPassword): Promise<PasswordHash>;
  compare(plain: string, hash: PasswordHash): Promise<boolean>;
}

export const PASSWORD_HASHER = Symbol('PasswordHasher');
