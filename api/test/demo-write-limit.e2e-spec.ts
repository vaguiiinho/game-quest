import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  TOKEN_ISSUER,
  type TokenIssuer,
} from '../src/modules/identity/application/ports/token-issuer.port';
import { AccountStatus } from '../src/modules/identity/domain/account-status.vo';
import { Email } from '../src/modules/identity/domain/email.vo';
import { PasswordHash } from '../src/modules/identity/domain/password-hash.vo';
import { PersonName } from '../src/modules/identity/domain/person-name.vo';
import { User } from '../src/modules/identity/domain/user.entity';
import { DEMO_WRITES_PER_MINUTE } from '../src/shared/presentation/guards/demo-write-throttler.guard';
import { createTestApp, type TestApp } from './support/create-test-app';

describe('demo write limit (e2e, V1.5 R42)', () => {
  let t: TestApp;
  const http = () => request(t.app.getHttpServer());
  const props = (email: string) => ({
    name: PersonName.create('Conta Teste'),
    email: Email.create(email),
    passwordHash: PasswordHash.create(`$2b$12$${'x'.repeat(53)}`),
    now: t.clock.now(),
  });
  const bearer = async (user: User): Promise<string> => {
    await t.users.save(user);
    const issuer = t.app.get<TokenIssuer>(TOKEN_ISSUER, { strict: false });
    return `Bearer ${issuer.issue({ userId: user.id.value, role: user.role }).accessToken}`;
  };
  const write = (token: string, path: string) =>
    http().post(path).set('Authorization', token).send({});

  beforeAll(async () => {
    t = await createTestApp({ realThrottler: true });
  });
  afterAll(() => t.app.close());

  it('caps DEMO writes across routes; reads and real accounts are not limited', async () => {
    const demo = await bearer(User.createDemo(props('demo@x.com')));
    const organizer = await bearer(
      User.create({ ...props('org@x.com'), role: 'ORGANIZER', status: AccountStatus.active() }),
    );
    for (let i = 0; i < DEMO_WRITES_PER_MINUTE; i += 1) {
      const path = i % 2 ? '/api/seasons' : `/api/quests/${randomUUID()}/publish`;
      expect((await write(demo, path)).status).not.toBe(429);
      expect((await write(organizer, path)).status).not.toBe(429);
    }
    expect((await write(demo, '/api/seasons')).status).toBe(429);
    expect((await write(demo, `/api/quests/${randomUUID()}/publish`)).status).toBe(429);
    await http().get('/api/seasons').set('Authorization', demo).expect(200);
    expect((await write(organizer, '/api/seasons')).status).not.toBe(429);
  });
});
