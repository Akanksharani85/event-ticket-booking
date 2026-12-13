import request from 'supertest';
import { bearer, setup } from './helpers';

const user = { name: 'Asha', email: 'asha@example.com', password: 'secret123' };

describe('auth', () => {
  it('registers a user and returns a token without the password hash', async () => {
    const res = await request(setup()).post('/api/auth/register').send(user);
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({ email: user.email, role: 'user' });
    expect(JSON.stringify(res.body)).not.toMatch(/hash|secret123/);
  });

  it('rejects duplicate emails, bad emails and short passwords', async () => {
    const app = setup();
    await request(app).post('/api/auth/register').send(user);
    expect((await request(app).post('/api/auth/register').send(user)).status).toBe(409);
    expect((await request(app).post('/api/auth/register').send({ ...user, email: 'nope' })).status).toBe(400);
    expect((await request(app).post('/api/auth/register').send({ ...user, email: 'b@x.io', password: '123' })).status).toBe(400);
  });

  it('logs in with correct credentials only', async () => {
    const app = setup();
    await request(app).post('/api/auth/register').send(user);
    const ok = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
    expect((await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong' })).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: 'x@y.io', password: 'secret123' })).status).toBe(401);
  });

  it('grants admin role only with the correct admin secret', async () => {
    const app = setup();
    const a = await request(app).post('/api/auth/register').send({ ...user, adminSecret: 'admin-secret' });
    const b = await request(app).post('/api/auth/register').send({ ...user, email: 'b@x.io', adminSecret: 'guess' });
    expect(a.body.user.role).toBe('admin');
    expect(b.body.user.role).toBe('user');
  });

  it('protects endpoints: missing or bad tokens give 401, bad JSON gives 400', async () => {
    const app = setup();
    expect((await request(app).get('/api/events')).status).toBe(401);
    expect((await request(app).get('/api/events').set(bearer('garbage'))).status).toBe(401);
    const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{oops');
    expect(bad.status).toBe(400);
  });
});
