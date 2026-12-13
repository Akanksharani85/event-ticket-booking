import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { AuthService } from './authService';
import { BookingService } from './bookingService';
import { DB } from './db';
import { EventService } from './eventService';
import { HttpError } from './errors';

export interface AppOptions { jwtSecret: string; adminSecret?: string }

/** Builds the Express app. The database is injected so tests can use an isolated one. */
export function createApp(db: DB, opts: AppOptions) {
  const auth = new AuthService(db, opts.jwtSecret, opts.adminSecret);
  const events = new EventService(db);
  const bookings = new BookingService(db);

  const app = express();
  app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
  app.use(express.json());

  // --- middleware -------------------------------------------------------
  const authenticate = (req: Request, _res: Response, next: NextFunction) => {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m) throw new HttpError(401, 'Authentication required');
    (req as any).user = auth.verify(m[1]);
    next();
  };
  const adminOnly = (req: Request, _res: Response, next: NextFunction) => {
    if ((req as any).user.role !== 'admin') throw new HttpError(403, 'Admin access required');
    next();
  };
  const uid = (req: Request): number => (req as any).user.id;
  const id = (req: Request) => Number(req.params.id);

  // --- routes -----------------------------------------------------------
  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.post('/api/auth/register', (req, res) => res.status(201).json(auth.register(req.body)));
  app.post('/api/auth/login', (req, res) => res.json(auth.login(req.body)));

  app.post('/api/events', authenticate, adminOnly, (req, res) => res.status(201).json(events.create(req.body)));
  app.get('/api/events', authenticate, (_req, res) => res.json(events.list()));
  app.get('/api/events/search', authenticate, (req, res) => res.json(events.search(req.query)));
  app.put('/api/events/:id', authenticate, adminOnly, (req, res) => res.json(events.update(id(req), req.body)));
  app.delete('/api/events/:id', authenticate, adminOnly, (req, res) => {
    events.remove(id(req));
    res.status(204).end();
  });
  app.post('/api/events/:id/add-seats', authenticate, adminOnly, (req, res) => res.json(events.addSeats(id(req), req.body)));
  app.post('/api/events/:id/book', authenticate, (req, res) =>
    res.status(201).json(bookings.book(uid(req), id(req), req.body?.tickets)));

  app.get('/api/bookings/me', authenticate, (req, res) => res.json(bookings.listForUser(uid(req))));
  app.post('/api/bookings/:id/cancel', authenticate, (req, res) => res.json(bookings.cancel(uid(req), id(req))));

  // --- error handling ---------------------------------------------------
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body' });
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });
  return app;
}
