import request from 'supertest';
import { createApp } from '../src/app';
import { createDb } from '../src/db';

export const ADMIN_SECRET = 'admin-secret';
export const setup = () => createApp(createDb(':memory:'), { jwtSecret: 'test', adminSecret: ADMIN_SECRET });
export type App = ReturnType<typeof setup>;

export const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
export const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString();
export const eventBody = (o: object = {}) => ({
  code: 'EVT1', name: 'Rock Night', venue: 'City Arena', category: 'concert',
  dateTime: inDays(5), price: 50, seatsAvailable: 10, ...o,
});

/** Registers a user and returns their JWT. */
export async function signup(app: App, email: string, admin = false) {
  const r = await request(app).post('/api/auth/register')
    .send({ name: 'Tester', email, password: 'secret123', ...(admin ? { adminSecret: ADMIN_SECRET } : {}) });
  return r.body.token as string;
}

export async function makeEvent(app: App, adminToken: string, o: object = {}) {
  const r = await request(app).post('/api/events').set(bearer(adminToken)).send(eventBody(o));
  return r.body;
}
