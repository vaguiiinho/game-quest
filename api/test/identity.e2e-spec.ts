import request from 'supertest';
import { CreateOrganizerUseCase } from '../src/modules/identity/application/use-cases/create-organizer.use-case';
import { createTestApp, type TestApp } from './support/create-test-app';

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
    expect(res.body).toMatchObject({ name: 'Ana', email: 'ana@x.com', role: 'PARTICIPANT' });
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
