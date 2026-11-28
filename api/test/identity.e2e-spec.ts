import request from 'supertest';
import { CreateOrganizerUseCase } from '../src/modules/identity/application/use-cases/create-organizer.use-case';
import { activateAllUsers, createTestApp, type TestApp } from './support/create-test-app';

describe('identity (e2e)', () => {
  let t: TestApp;
  const http = () => request(t.app.getHttpServer());

  beforeAll(async () => {
    t = await createTestApp();
    await t.app
      .get(CreateOrganizerUseCase)
      .execute({ name: 'Org', email: 'org@x.com', password: 'Organizer123' });
  });
  afterAll(async () => {
    await t.app.close();
  });

  it('POST /api/auth/register -> 201 creates a PARTICIPANT without leaking the hash', async () => {
    const res = await http()
      .post('/api/auth/register')
      .send({ name: 'Ana', email: 'Ana@x.com', password: 'Senha1234' })
      .expect(201);
    expect(res.body).toMatchObject({
      name: 'Ana',
      email: 'ana@x.com',
      role: 'PARTICIPANT',
      status: 'PENDING_APPROVAL',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/hash|Senha1234/i);
  });

  it('POST /api/auth/register -> 400 on malformed body, 422 on domain violation, 409 on duplicate', async () => {
    await http().post('/api/auth/register').send({ name: 'Ana' }).expect(400);
    await http()
      .post('/api/auth/register')
      .send({ name: 'Bia', email: 'bia@x.com', password: 'Senha1234', role: 'ORGANIZER' })
      .expect(400);
    const weak = await http()
      .post('/api/auth/register')
      .send({ name: 'Bia', email: 'bia@x.com', password: 'weak' })
      .expect(422);
    expect(weak.body.code).toBe('INVALID_PASSWORD');
    const dup = await http()
      .post('/api/auth/register')
      .send({ name: 'Ana 2', email: 'ana@x.com', password: 'Senha1234' })
      .expect(409);
    expect(dup.body.code).toBe('EMAIL_ALREADY_IN_USE');
  });

  it('POST /api/auth/login -> 200 with a JWT; 401 INVALID_CREDENTIALS generic; 400 on bad body', async () => {
    activateAllUsers(t); // V1.1: o cadastro nasce pendente (ver accounts.e2e-spec.ts)
    const ok = await http()
      .post('/api/auth/login')
      .send({ email: 'ana@x.com', password: 'Senha1234' })
      .expect(200);
    expect(ok.body).toMatchObject({ role: 'PARTICIPANT', expiresIn: 3600 });
    expect(ok.body.accessToken.split('.')).toHaveLength(3);

    const wrongPassword = await http()
      .post('/api/auth/login')
      .send({ email: 'ana@x.com', password: 'Errada123' })
      .expect(401);
    const unknownUser = await http()
      .post('/api/auth/login')
      .send({ email: 'ghost@x.com', password: 'Senha1234' })
      .expect(401);
    expect(wrongPassword.body).toEqual(unknownUser.body);
    expect(wrongPassword.body.code).toBe('INVALID_CREDENTIALS');
    await http().post('/api/auth/login').send({ email: 'ana@x.com' }).expect(400);
  });

  it('GET /api/me -> 401 without/invalid token, 200 with token', async () => {
    await http().get('/api/me').expect(401);
    await http().get('/api/me').set('Authorization', 'Bearer garbage').expect(401);
    await http().get('/api/me').set('Authorization', 'Basic abc').expect(401);
    const { body } = await http()
      .post('/api/auth/login')
      .send({ email: 'ana@x.com', password: 'Senha1234' });
    const me = await http()
      .get('/api/me')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(200);
    expect(me.body).toMatchObject({
      name: 'Ana',
      email: 'ana@x.com',
      role: 'PARTICIPANT',
      status: 'ACTIVE',
      historicalXp: 0,
      rank: 'NOVICE',
      nextRankXp: 1000,
      userId: body.userId,
    });
    expect(typeof me.body.avatarConfigJson).toBe('string');
  });

  it('organizer logs in with the seeded account and keeps its role', async () => {
    const { body } = await http()
      .post('/api/auth/login')
      .send({ email: 'org@x.com', password: 'Organizer123' })
      .expect(200);
    expect(body.role).toBe('ORGANIZER');
  });

  it('GET /api/health stays public', async () => {
    await http().get('/api/health').expect(200, { status: 'ok' });
  });
});

describe('auth rate limit (e2e)', () => {
  let t: TestApp;
  const http = () => request(t.app.getHttpServer());

  beforeAll(async () => {
    t = await createTestApp({ realThrottler: true });
  });
  afterAll(async () => {
    await t.app.close();
  });

  it('does not throttle logins coming from different client IPs (X-Forwarded-For)', async () => {
    for (let i = 1; i <= 11; i++) {
      const res = await http()
        .post('/api/auth/login')
        .set('X-Forwarded-For', `203.0.113.${i}`)
        .send({ email: 'same@x.com', password: 'Senha1234' });
      expect(res.status).toBe(401);
    }
  });

  it('returns 429 on the 11th login of the same ip+email (case-insensitive e-mail)', async () => {
    const statuses: number[] = [];
    for (let i = 1; i <= 11; i++) {
      const res = await http()
        .post('/api/auth/login')
        .set('X-Forwarded-For', '198.51.100.9')
        .send({ email: i % 2 ? 'Rate@x.com' : 'rate@x.com', password: 'Senha1234' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
    // outro e-mail do mesmo IP segue livre
    await http()
      .post('/api/auth/login')
      .set('X-Forwarded-For', '198.51.100.9')
      .send({ email: 'other@x.com', password: 'Senha1234' })
      .expect(401);
  });

  it('throttles POST /auth/register per ip+email', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await http()
        .post('/api/auth/register')
        .set('X-Forwarded-For', '192.0.2.50')
        .send({ name: 'Zed', email: 'zed@x.com', password: 'weak' });
      statuses.push(res.status);
    }
    expect(statuses[9]).toBe(422);
    expect(statuses[10]).toBe(429);
  });
});
