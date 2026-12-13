import { HttpError } from './errors';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

export interface EventInput {
  code: string; name: string; venue: string; category: string;
  dateTime: string; price: number; seatsAvailable: number;
}

/** Required non-empty string. */
export function str(v: unknown, field: string): string {
  if (typeof v !== 'string' || !v.trim()) throw new HttpError(400, `${field} is required`);
  return v.trim();
}

/** Positive whole number (used for ticket and seat counts). */
export function positiveInt(v: unknown, field: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) {
    throw new HttpError(400, `${field} must be a whole number of at least 1`);
  }
  return v;
}

/** Validates an event payload. With partial=true only supplied fields are checked (for PUT). */
export function parseEvent(body: any, partial = false): Partial<EventInput> {
  const out: Partial<EventInput> = {};
  const wants = (k: string) => !partial || body?.[k] !== undefined;

  if (wants('code')) out.code = str(body?.code, 'code').toUpperCase();
  if (wants('name')) out.name = str(body?.name, 'name');
  if (wants('venue')) out.venue = str(body?.venue, 'venue');
  if (wants('category')) {
    const c = str(body?.category, 'category').toLowerCase();
    if (!CATEGORIES.includes(c)) throw new HttpError(400, `category must be one of: ${CATEGORIES.join(', ')}`);
    out.category = c;
  }
  if (wants('dateTime')) {
    const d = typeof body?.dateTime === 'string' ? new Date(body.dateTime) : new Date(NaN);
    if (isNaN(d.getTime())) throw new HttpError(400, 'dateTime must be a valid date');
    out.dateTime = d.toISOString();
  }
  if (wants('price')) {
    if (typeof body?.price !== 'number' || !(body.price >= 0)) throw new HttpError(400, 'price must be a number >= 0');
    out.price = body.price;
  }
  if (!partial) {
    const s = body?.seatsAvailable;
    if (typeof s !== 'number' || !Number.isInteger(s) || s < 0) throw new HttpError(400, 'seatsAvailable must be a whole number >= 0');
    out.seatsAvailable = s;
  }
  return out;
}
