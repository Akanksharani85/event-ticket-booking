import { DB } from './db';
import { HttpError } from './errors';
import { positiveInt } from './validation';

const toBooking = (r: any) => ({
  id: r.id, eventId: r.event_id, eventName: r.name, eventCode: r.code, venue: r.venue,
  eventDateTime: r.date_time, tickets: r.tickets, totalPrice: r.total_price,
  bookedAt: r.booked_at, status: r.status,
  canCancel: r.status === 'confirmed' && r.date_time > new Date().toISOString(),
});

const SELECT = `SELECT b.*, e.name, e.code, e.venue, e.date_time
                FROM bookings b JOIN events e ON e.id = b.event_id`;

/** Booking and cancellation rules. Seat changes and booking rows are written atomically. */
export class BookingService {
  constructor(private db: DB) {}

  book(userId: number, eventId: number, ticketsRaw: unknown) {
    const tickets = positiveInt(ticketsRaw, 'tickets');
    return this.db.transaction(() => {
      const ev = this.db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as any;
      if (!ev) throw new HttpError(404, 'Event not found');
      if (ev.date_time <= new Date().toISOString()) throw new HttpError(400, 'This event has already started');
      if (tickets > ev.seats_available) {
        throw new HttpError(409, `Only ${ev.seats_available} seat(s) available`);
      }
      this.db.prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ?').run(tickets, eventId);
      const info = this.db
        .prepare('INSERT INTO bookings (user_id, event_id, tickets, total_price, booked_at, status) VALUES (?,?,?,?,?,?)')
        .run(userId, eventId, tickets, ev.price * tickets, new Date().toISOString(), 'confirmed');
      return this.find(Number(info.lastInsertRowid));
    })();
  }

  listForUser(userId: number) {
    return this.db.prepare(`${SELECT} WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id DESC`).all(userId).map(toBooking);
  }

  cancel(userId: number, bookingId: number) {
    return this.db.transaction(() => {
      const b = this.db.prepare(`${SELECT} WHERE b.id = ?`).get(bookingId) as any;
      if (!b) throw new HttpError(404, 'Booking not found');
      if (b.user_id !== userId) throw new HttpError(403, 'You can only cancel your own bookings');
      if (b.status === 'cancelled') throw new HttpError(409, 'Booking is already cancelled');
      if (b.date_time <= new Date().toISOString()) throw new HttpError(400, 'The event has already started');
      this.db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(bookingId);
      this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(b.tickets, b.event_id);
      return this.find(bookingId);
    })();
  }

  private find(id: number) {
    return toBooking(this.db.prepare(`${SELECT} WHERE b.id = ?`).get(id));
  }
}
