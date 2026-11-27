import { Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import type { PasswordHasher } from '../application/ports/password-hasher.port';
import { PasswordHash } from '../domain/password-hash.vo';
import type { PlainPassword } from '../domain/plain-password.vo';

export const BCRYPT_COST = 12;

@Injectable()
export class BcryptPasswordHasher implements PasswordHasher {
  async hash(plain: PlainPassword): Promise<PasswordHash> {
    return PasswordHash.create(await bcrypt.hash(plain.value, BCRYPT_COST));
  }

  compare(plain: string, hash: PasswordHash): Promise<boolean> {
    return bcrypt.compare(plain, hash.value);
  }
}
