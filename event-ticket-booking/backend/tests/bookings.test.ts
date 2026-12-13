import request from 'supertest';
import { App, bearer, inDays, makeEvent, setup, signup } from './helpers';

const book = (app: App, token: string, id: number, tickets: unknown) =>
  request(app).post(`/api/events/${id}/book`).set(bearer(token)).send({ tickets });
const seats = async (app: App, token: string, id: number) =>
  (await request(app).get('/api/events').set(bearer(token))).body.find((e: any) => e.id === id).seatsAvailable;

async function world() {
  const app = setup();
  const admin = await signup(app, 'a@x.io', true);
  const user = await signup(app, 'u@x.io');
  const ev = await makeEvent(app, admin);
  return { app, admin, user, ev };
}

describe('booking', () => {
  it('creates a confirmed booking, stores the total and decreases seats', async () => {
    const { app, admin, user, ev } = await world();
    const res = await book(app, user, ev.id, 3);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ tickets: 3, totalPrice: 150, status: 'confirmed', eventId: ev.id });
    expect(res.body.bookedAt).toBeTruthy();
    expect(await seats(app, admin, ev.id)).toBe(7);
  });

  it('keeps the price at time of booking after the event price changes', async () => {
    const { app, admin, user, ev } = await world();
    await book(app, user, ev.id, 2);
    await request(app).put(`/api/events/${ev.id}`).set(bearer(admin)).send({ price: 500 });
    const mine = await request(app).get('/api/bookings/me').set(bearer(user));
    expect(mine.body[0].totalPrice).toBe(100);
  });

  it.each([0, -1, 1.5, '2', null, undefined])('rejects invalid ticket count %p and leaves seats unchanged', async (bad) => {
    const { app, admin, user, ev } = await world();
    expect((await book(app, user, ev.id, bad)).status).toBe(400);
    expect(await seats(app, admin, ev.id)).toBe(10);
  });

  it('rejects more tickets than seats available, and sold-out events', async () => {
    const { app, admin, user, ev } = await world();
    const tooMany = await book(app, user, ev.id, 11);
    expect(tooMany.status).toBe(409);
    expect(await seats(app, admin, ev.id)).toBe(10);
    expect((await book(app, user, ev.id, 10)).status).toBe(201);
    expect((await book(app, user, ev.id, 1)).status).toBe(409);
  });

  it('rejects booking past events and unknown events', async () => {
    const { app, admin, user } = await world();
    const past = await makeEvent(app, admin, { code: 'OLD', dateTime: inDays(-1) });
    const res = await book(app, user, past.id, 1);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already started/);
    expect((await book(app, user, 999, 1)).status).toBe(404);
  });

  it("lists only the logged-in user's bookings", async () => {
    const { app, user, ev } = await world();
    const other = await signup(app, 'o@x.io');
    await book(app, user, ev.id, 1);
    await book(app, other, ev.id, 2);
    const mine = await request(app).get('/api/bookings/me').set(bearer(user));
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0]).toMatchObject({ tickets: 1, eventName: 'Rock Night', canCancel: true });
  });
});

describe('cancellation', () => {
  const cancel = (app: App, token: string, id: number) =>
    request(app).post(`/api/bookings/${id}/cancel`).set(bearer(token));

  it('cancels a booking and returns its tickets to the seats available', async () => {
    const { app, admin, user, ev } = await world();
    const b = (await book(app, user, ev.id, 4)).body;
    const res = await cancel(app, user, b.id);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'cancelled', canCancel: false });
    expect(await seats(app, admin, ev.id)).toBe(10);
  });

  it('cannot cancel twice and does not return seats a second time', async () => {
    const { app, admin, user, ev } = await world();
    const b = (await book(app, user, ev.id, 4)).body;
    await cancel(app, user, b.id);
    expect((await cancel(app, user, b.id)).status).toBe(409);
    expect(await seats(app, admin, ev.id)).toBe(10);
  });

  it("only lets the booking's owner cancel", async () => {
    const { app, user, ev } = await world();
    const other = await signup(app, 'o@x.io');
    const b = (await book(app, user, ev.id, 1)).body;
    expect((await cancel(app, other, b.id)).status).toBe(403);
    expect((await cancel(app, user, 999)).status).toBe(404);
  });

  it('cannot cancel once the event has started', async () => {
    const { app, admin, user, ev } = await world();
    const b = (await book(app, user, ev.id, 1)).body;
    await request(app).put(`/api/events/${ev.id}`).set(bearer(admin)).send({ dateTime: inDays(-1) });
    const res = await cancel(app, user, b.id);
    expect(res.status).toBe(400);
    const mine = await request(app).get('/api/bookings/me').set(bearer(user));
    expect(mine.body[0].canCancel).toBe(false);
  });
});
