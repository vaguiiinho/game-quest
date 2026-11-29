import { decodeCursor, encodeCursor } from '../../../../shared/application/cursor';
import { ValidationError } from '../../../../shared/domain/errors/domain-error';
import { AccountStatus } from '../../domain/account-status.vo';
import { assertAdmin } from '../admin-actor';
import type { UserRepository } from '../ports/user.repository';

export type ListUsersInput = {
  actorId: string;
  status?: string;
  role?: string;
  query?: string;
  cursor?: string;
  limit?: number;
};
export type ListUsersOutput = {
  items: {
    userId: string;
    name: string;
    email: string;
    role: string;
    status: string;
    createdAt: string;
    statusChangedAt: string | null;
  }[];
  nextCursor: string | null;
  counts: { pending: number; active: number; deactivated: number };
};

export const LIST_USERS_DEFAULT_LIMIT = 20;
export const LIST_USERS_MAX_LIMIT = 50;
const MAX_QUERY_LENGTH = 80;
/** `DEMO` nunca e listado nem filtravel (D5). */
const ROLES = ['ADMIN', 'ORGANIZER', 'PARTICIPANT'] as const;

export class ListUsersUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(input: ListUsersInput): Promise<ListUsersOutput> {
    await assertAdmin(this.users, input.actorId);
    const status = input.status ? AccountStatus.create(input.status).value : undefined;
    const role = input.role ? ROLES.find((r) => r === input.role) : undefined;
    if (input.role && !role) throw new ValidationError('Unknown role filter', 'INVALID_ROLE');
    const query = input.query?.trim();
    if (query && query.length > MAX_QUERY_LENGTH) {
      throw new ValidationError(`Search must have at most ${MAX_QUERY_LENGTH} characters`);
    }
    const limit = input.limit ?? LIST_USERS_DEFAULT_LIMIT;
    if (!Number.isInteger(limit) || limit < 1 || limit > LIST_USERS_MAX_LIMIT) {
      throw new ValidationError(`limit must be between 1 and ${LIST_USERS_MAX_LIMIT}`);
    }

    const rows = await this.users.list({
      status,
      role,
      query: query || undefined,
      after: decodeCursor(input.cursor),
      limit: limit + 1,
    });
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map((u) => ({
        userId: u.id.value,
        name: u.name.value,
        email: u.email.value,
        role: u.role,
        status: u.status.value,
        createdAt: u.createdAt.toISOString(),
        statusChangedAt: u.statusChangedAt?.toISOString() ?? null,
      })),
      nextCursor: rows.length > limit && last ? encodeCursor(last.createdAt, last.id.value) : null,
      counts: await this.users.countByStatus(),
    };
  }
}
