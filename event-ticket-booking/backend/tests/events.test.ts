import request from 'supertest';
import { bearer, eventBody, inDays, makeEvent, setup, signup } from './helpers';

describe('events', () => {
  it('lets an admin create an event and normalises the code', async () => {
    const app = setup();
    const admin = await signup(app, 'a@x.io', true);
    const res = await request(app).post('/api/events').set(bearer(admin)).send(eventBody({ code: 'rock-1' }));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ code: 'ROCK-1', name: 'Rock Night', seatsAvailable: 10, price: 50 });
  });

  it('forbids non-admins from create, update, delete and add-seats', async () => {
    const app = setup();
    const admin = await signup(app, 'a@x.io', true);
    const user = await signup(app, 'u@x.io');
    const ev = await makeEvent(app, admin);
    expect((await request(app).post('/api/events').set(bearer(user)).send(eventBody())).status).toBe(403);
    expect((await request(app).put(`/api/events/${ev.id}`).set(bearer(user)).send({ name: 'x' })).status).toBe(403);
    expect((await request(app).delete(`/api/events/${ev.id}`).set(bearer(user))).status).toBe(403);
    expect((await request(app).post(`/api/events/${ev.id}/add-seats`).set(bearer(user)).send({ seats: 5 })).status).toBe(403);
  });

  it('rejects invalid payloads', async () => {
    const app = setup();
    const admin = await signup(app, 'a@x.io', true);
    for (const bad of [{ name: '' }, { category: 'opera' }, { dateTime: 'soon' }, { price: -1 }, { seatsAvailable: 1.5 }]) {
      const res = await request(app).post('/api/events').set(bearer(admin)).send(eventBody(bad));
      expect(res.status).toBe(400);
    }
  });

  it('rejects a duplicate event code on create and on update', async () => {
    const app = setup();
    const admin = await signup(app, 'a@x.io', true);
    await makeEvent(app, admin, { code: 'A1' });
    const second = await makeEvent(app, admin, { code: 'B2' });
    const dup = await request(app).post('/api/events').set(bearer(admin)).send(eventBody({ code: 'a1' }));
    expect(dup.status).toBe(409);
    expect(dup.body.error).toMatch(/already exists/);
    const upd = await request(app).put(`/api/events/${second.id}`).set(bearer(admin)).send({ code: 'A1' });
    expect(upd.status).toBe(409);
  });

  it('updates an event, allowing it to keep its own code', async () => {
    const app = setup();
    const admin = await signup(app, 'a@x.io', true);
    const ev = await makeEvent(app, admin);
    const res = await request(app).put(`/api/events/${ev.id}`).set(bearer(admin)).send({ code: 'EVT1', price: 75, venue: 'Dome' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ price: 75, venue: 'Dome', name: 'Rock Night' });
    expect((await request(app).put(`/api/events/${ev.id}`).set(bearer(admin)).send({})).status).toBe(400);
    expect((await request(app).put('/api/events/999').set(bearer(admin)).send({ name: 'x' })).status).toBe(404);
  });

  it('deletes an event, and blocks deletion while bookings are confirmed', async () => {
    const app = setup();
    const admin = await signup(app, 'a@x.io', true);
    const user = await signup(app, 'u@x.io');
    const free = await makeEvent(app, admin, { code: 'F1' });
    const busy = await makeEvent(app, admin, { code: 'B1' });
    await request(app).post(`/api/events/${busy.id}/book`).set(bearer(user)).send({ tickets: 1 });
    expect((await request(app).delete(`/api/events/${free.id}`).set(bearer(admin))).status).toBe(204);
    expect((await request(app).delete(`/api/events/${free.id}`).set(bearer(admin))).status).toBe(404);
    expect((await request(app).delete(`/api/events/${busy.id}`).set(bearer(admin))).status).toBe(409);
  });

  it('lists only upcoming events, soonest first', async () => {
    const app = setup();
    const admin = await signup(app, 'a@x.io', true);
    await makeEvent(app, admin, { code: 'LATE', dateTime: inDays(9) });
    await makeEvent(app, admin, { code: 'PAST', dateTime: inDays(-2) });
    await makeEvent(app, admin, { code: 'SOON', dateTime: inDays(1) });
    const res = await request(app).get('/api/events').set(bearer(admin));
    expect(res.body.map((e: any) => e.code)).toEqual(['SOON', 'LATE']);
  });

  it('searches by name, venue, category, date range and price range', async () => {
    const app = setup();
    const admin = await signup(app, 'a@x.io', true);
    await makeEvent(app, admin, { code: 'C1', name: 'Jazz Evening', venue: 'Blue Hall', category: 'concert', price: 30, dateTime: inDays(2) });
    await makeEvent(app, admin, { code: 'S1', name: 'Derby Day', venue: 'Stadium', category: 'sports', price: 90, dateTime: inDays(10) });
    await makeEvent(app, admin, { code: 'T1', name: 'Hamlet', venue: 'Blue Hall', category: 'theatre', price: 60, dateTime: inDays(20) });
    const find = async (qs: string) =>
      (await request(app).get(`/api/events/search?${qs}`).set(bearer(admin))).body.map((e: any) => e.code);

    expect(await find('q=jazz')).toEqual(['C1']);
    expect(await find('venue=blue')).toEqual(['C1', 'T1']);
    expect(await find('category=sports')).toEqual(['S1']);
    expect(await find('minPrice=50&maxPrice=100')).toEqual(['S1', 'T1']);
    expect(await find(`from=${inDays(5).slice(0, 10)}&to=${inDays(15).slice(0, 10)}`)).toEqual(['S1']);
    expect(await find('category=sports&maxPrice=10')).toEqual([]);
    expect((await request(app).get('/api/events/search?minPrice=abc').set(bearer(admin))).status).toBe(400);
    expect((await request(app).get('/api/events/search?from=never').set(bearer(admin))).status).toBe(400);
  });

  it('adds seats to an event (admin, positive whole numbers only)', async () => {
    const app = setup();
    const admin = await signup(app, 'a@x.io', true);
    const ev = await makeEvent(app, admin);
    const ok = await request(app).post(`/api/events/${ev.id}/add-seats`).set(bearer(admin)).send({ seats: 50 });
    expect(ok.body.seatsAvailable).toBe(60);
    for (const seats of [0, -3, 2.5, '5']) {
      expect((await request(app).post(`/api/events/${ev.id}/add-seats`).set(bearer(admin)).send({ seats })).status).toBe(400);
    }
    expect((await request(app).post('/api/events/999/add-seats').set(bearer(admin)).send({ seats: 1 })).status).toBe(404);
  });
});
