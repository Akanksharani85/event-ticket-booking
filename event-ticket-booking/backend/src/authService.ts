import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { DB } from './db';
import { HttpError } from './errors';
import { str } from './validation';

export interface AuthUser { id: number; role: string }

/** Registration, login and JWT verification. */
export class AuthService {
  constructor(private db: DB, private jwtSecret: string, private adminSecret?: string) {}

  register(body: any) {
    const name = str(body?.name, 'name');
    const email = str(body?.email, 'email').toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'email is invalid');
    if (typeof body?.password !== 'string' || body.password.length < 6) {
      throw new HttpError(400, 'password must be at least 6 characters');
    }
    if (this.db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      throw new HttpError(409, 'Email is already registered');
    }
    // A matching adminSecret grants the admin role (simple bootstrap for the kata).
    const role = this.adminSecret && body.adminSecret === this.adminSecret ? 'admin' : 'user';
    const info = this.db
      .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run(name, email, bcrypt.hashSync(body.password, 10), role);
    return this.session({ id: Number(info.lastInsertRowid), name, email, role });
  }

  login(body: any) {
    const email = String(body?.email ?? '').toLowerCase();
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
    if (!row || typeof body?.password !== 'string' || !bcrypt.compareSync(body.password, row.password_hash)) {
      throw new HttpError(401, 'Invalid email or password');
    }
    return this.session({ id: row.id, name: row.name, email: row.email, role: row.role });
  }

  verify(token: string): AuthUser {
    try {
      const p = jwt.verify(token, this.jwtSecret) as any;
      return { id: Number(p.sub), role: p.role };
    } catch {
      throw new HttpError(401, 'Invalid or expired token');
    }
  }

  private session(user: { id: number; name: string; email: string; role: string }) {
    const token = jwt.sign({ sub: String(user.id), role: user.role }, this.jwtSecret, { expiresIn: '12h' });
    return { token, user };
  }
}
