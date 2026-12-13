import { DB } from './db';
import { HttpError } from './errors';
import { EventInput, parseEvent, positiveInt } from './validation';

const toEvent = (r: any) => ({
  id: r.id, code: r.code, name: r.name, venue: r.venue, category: r.category,
  dateTime: r.date_time, price: r.price, seatsAvailable: r.seats_available,
});

/** Maps API field names to column names for dynamic updates. */
const COLUMNS: Record<string, string> = {
  code: 'code', name: 'name', venue: 'venue', category: 'category', dateTime: 'date_time', price: 'price',
};

/** Event CRUD, search and seat management. */
export class EventService {
  constructor(private db: DB) {}

  get(id: number) {
    const row = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    if (!row) throw new HttpError(404, 'Event not found');
    return toEvent(row);
  }

  create(body: any) {
    const e = parseEvent(body) as EventInput;
    this.assertCodeFree(e.code);
    const info = this.db
      .prepare('INSERT INTO events (code, name, venue, category, date_time, price, seats_available) VALUES (?,?,?,?,?,?,?)')
      .run(e.code, e.name, e.venue, e.category, e.dateTime, e.price, e.seatsAvailable);
    return this.get(Number(info.lastInsertRowid));
  }

  /** Upcoming events, soonest first. */
  list() {
    return this.search({});
  }

  /** Upcoming events matching the optional filters. */
  search(f: Record<string, any>) {
    const where = ['date_time > ?'];
    const args: any[] = [new Date().toISOString()];
    const text = (v: any) => (typeof v === 'string' && v.trim() ? `%${v.trim()}%` : null);

    if (text(f.q)) { where.push('name LIKE ?'); args.push(text(f.q)); }
    if (text(f.venue)) { where.push('venue LIKE ?'); args.push(text(f.venue)); }
    if (f.category) { where.push('category = ?'); args.push(String(f.category).toLowerCase()); }
    if (f.from) { where.push('date_time >= ?'); args.push(this.date(f.from, 'from', false)); }
    if (f.to) { where.push('date_time <= ?'); args.push(this.date(f.to, 'to', true)); }
    if (f.minPrice !== undefined && f.minPrice !== '') { where.push('price >= ?'); args.push(this.num(f.minPrice, 'minPrice')); }
    if (f.maxPrice !== undefined && f.maxPrice !== '') { where.push('price <= ?'); args.push(this.num(f.maxPrice, 'maxPrice')); }

    return this.db
      .prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY date_time ASC`)
      .all(...args)
      .map(toEvent);
  }

  update(id: number, body: any) {
    this.get(id);
    const patch = parseEvent(body, true) as Record<string, any>;
    if (patch.code) this.assertCodeFree(patch.code, id);
    const keys = Object.keys(patch).filter((k) => k in COLUMNS);
    if (!keys.length) throw new HttpError(400, 'No updatable fields supplied');
    this.db
      .prepare(`UPDATE events SET ${keys.map((k) => `${COLUMNS[k]} = ?`).join(', ')} WHERE id = ?`)
      .run(...keys.map((k) => patch[k]), id);
    return this.get(id);
  }

  remove(id: number) {
    this.get(id);
    const active = this.db.prepare("SELECT 1 FROM bookings WHERE event_id = ? AND status = 'confirmed'").get(id);
    if (active) throw new HttpError(409, 'Event has confirmed bookings and cannot be deleted');
    this.db.transaction(() => {
      this.db.prepare('DELETE FROM bookings WHERE event_id = ?').run(id);
      this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
    })();
  }

  addSeats(id: number, body: any) {
    const seats = positiveInt(body?.seats, 'seats');
    this.get(id);
    this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(seats, id);
    return this.get(id);
  }

  private assertCodeFree(code: string, exceptId?: number) {
    const hit = this.db.prepare('SELECT id FROM events WHERE code = ?').get(code) as any;
    if (hit && hit.id !== exceptId) throw new HttpError(409, `Event code "${code}" already exists`);
  }

  private date(v: any, field: string, endOfDay: boolean): string {
    const s = String(v);
    const d = new Date(endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T23:59:59.999Z` : s);
    if (isNaN(d.getTime())) throw new HttpError(400, `${field} must be a valid date`);
    return d.toISOString();
  }

  private num(v: any, field: string): number {
    const n = Number(v);
    if (!Number.isFinite(n)) throw new HttpError(400, `${field} must be a number`);
    return n;
  }
}
