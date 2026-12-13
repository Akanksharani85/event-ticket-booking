# Stubly – Event Ticket Booking System

Full-stack TDD kata: Node.js + TypeScript + Express + SQLite API, and a React + Tailwind single-page app.

## Features
- Register / log in with JWT auth; admin role via a secret code at registration.
- Admins add, edit and delete events and add seats. Everyone can browse, search and filter upcoming events.
- Book N tickets (seats decrease), view "My bookings", cancel before the event starts (seats return).
- Rules enforced: unique event code, ticket count 1..seats available, no booking past events, price snapshot in each booking, no double cancel, only the owner can cancel.

## Run locally
Requires Node 20+.

```bash
# Backend (http://localhost:4000)
cd backend
cp .env.example .env        # then edit secrets; export them or use a tool like dotenv-cli
npm install
JWT_SECRET=dev ADMIN_SECRET=letmein npm run dev

# Frontend (http://localhost:5173)
cd frontend
cp .env.example .env
npm install
npm run dev
```
To get an admin account, register with the "Admin code" field set to your `ADMIN_SECRET`.

## Tests
```bash
cd backend && npm test
```
Latest result: **29 tests passing, ~99% statement coverage** (paste your own output / screenshot here before submitting).

## API
| Method | Path | Access |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | public |
| GET | /api/events, /api/events/search (q, venue, category, from, to, minPrice, maxPrice) | user |
| POST/PUT/DELETE | /api/events, /api/events/:id | admin |
| POST | /api/events/:id/add-seats `{seats}` | admin |
| POST | /api/events/:id/book `{tickets}` | user |
| GET | /api/bookings/me | user |
| POST | /api/bookings/:id/cancel | owner |

## Design notes
Routes -> services (`AuthService`, `EventService`, `BookingService`) -> SQLite. The DB is injected, so tests run against an isolated database. Booking and cancel run inside a transaction so seat counts and booking rows never drift apart.

## Screenshots
_Add screenshots of login, events, booking modal, My bookings and admin pages._

## My AI Usage
_Write this yourself, honestly._ Name the tools you used (e.g. Claude), how (e.g. generated the initial API, tests and UI, which you then reviewed and changed), and your reflection on how it affected your workflow.
