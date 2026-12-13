import { useCallback, useEffect, useState } from 'react';
import { api, money, when } from './api';

const TONE = { concert: 'bg-iris', conference: 'bg-teal-600', sports: 'bg-orange-500', theatre: 'bg-rose-600' };
const EMPTY = { q: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

export default function Events({ token, notify }) {
  const [filters, setFilters] = useState(EMPTY);
  const [events, setEvents] = useState(null);
  const [booking, setBooking] = useState(null);

  const load = useCallback(async (f) => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== ''));
    try { setEvents(await api(`/api/events/search?${qs}`, { token })); } catch (e) { notify(e.message, true); }
  }, [token, notify]);
  useEffect(() => { load(EMPTY); }, [load]);

  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); load(filters); }} className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <input className="input" placeholder="Event name" value={filters.q} onChange={set('q')} aria-label="Event name" />
        <input className="input" placeholder="Venue" value={filters.venue} onChange={set('venue')} aria-label="Venue" />
        <select className="input" value={filters.category} onChange={set('category')} aria-label="Category">
          <option value="">All categories</option>
          {Object.keys(TONE).map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex gap-2">
          <input className="input" type="number" min="0" placeholder="Min ₹" value={filters.minPrice} onChange={set('minPrice')} aria-label="Minimum price" />
          <input className="input" type="number" min="0" placeholder="Max ₹" value={filters.maxPrice} onChange={set('maxPrice')} aria-label="Maximum price" />
        </div>
        <div><label className="label">From</label><input className="input" type="date" value={filters.from} onChange={set('from')} /></div>
        <div><label className="label">To</label><input className="input" type="date" value={filters.to} onChange={set('to')} /></div>
        <div className="flex items-end gap-2 lg:col-span-2">
          <button className="btn-primary">Search</button>
          <button type="button" className="btn-ghost" onClick={() => { setFilters(EMPTY); load(EMPTY); }}>Clear</button>
        </div>
      </form>

      {events === null ? <p className="mt-8 text-ink/60">Loading events…</p>
        : events.length === 0 ? <p className="mt-8 rounded-2xl bg-white p-8 text-center text-ink/70">No upcoming events match. Try clearing the filters.</p>
        : <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{events.map((ev) => <Stub key={ev.id} ev={ev} onBook={() => setBooking(ev)} />)}</div>}

      {booking && <BookModal ev={booking} token={token} onClose={() => setBooking(null)}
        onDone={() => { setBooking(null); notify('Booking confirmed'); load(filters); }} notify={notify} />}
    </div>
  );
}

function Stub({ ev, onBook }) {
  const started = new Date(ev.dateTime) <= new Date();
  const soldOut = ev.seatsAvailable === 0;
  return (
    <article className="stub overflow-hidden rounded-2xl bg-white shadow-md shadow-ink/10" style={{ '--cut': '112px' }}>
      <div className={`${TONE[ev.category] || 'bg-ink'} flex h-28 flex-col justify-end p-4 text-white`}>
        <span className="text-xs font-semibold capitalize opacity-90">{ev.category} · {ev.code}</span>
        <h3 className="text-xl font-extrabold leading-tight">{ev.name}</h3>
      </div>
      <div className="space-y-1 border-t-2 border-dashed border-ink/15 p-4 text-sm">
        <p className="font-semibold">{when(ev.dateTime)}</p>
        <p className="text-ink/70">{ev.venue}</p>
        <div className="flex items-end justify-between pt-3">
          <div>
            <p className="text-2xl font-extrabold">{money(ev.price)}</p>
            <p className={`text-xs ${ev.seatsAvailable <= 5 ? 'font-semibold text-red-700' : 'text-ink/60'}`}>{soldOut ? 'Sold out' : `${ev.seatsAvailable} seats left`}</p>
          </div>
          <button className="btn-primary" disabled={soldOut || started} onClick={onBook}>{soldOut ? 'Sold out' : started ? 'Started' : 'Book'}</button>
        </div>
      </div>
    </article>
  );
}

function BookModal({ ev, token, onClose, onDone, notify }) {
  const [tickets, setTickets] = useState(1);
  const [busy, setBusy] = useState(false);
  async function confirm() {
    setBusy(true);
    try { await api(`/api/events/${ev.id}/book`, { method: 'POST', token, body: { tickets: Number(tickets) } }); onDone(); }
    catch (e) { notify(e.message, true); setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-ink/50 p-4" role="dialog" aria-modal="true" aria-label={`Book ${ev.name}`}>
      <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6">
        <h2 className="text-xl font-extrabold">{ev.name}</h2>
        <div>
          <label className="label" htmlFor="tix">Number of tickets (max {ev.seatsAvailable})</label>
          <input id="tix" className="input" type="number" min="1" max={ev.seatsAvailable} value={tickets} onChange={(e) => setTickets(e.target.value)} />
        </div>
        <p className="text-lg font-bold">Total: {money(ev.price * (Number(tickets) || 0))}</p>
        <div className="flex gap-2">
          <button className="btn-primary flex-1" disabled={busy} onClick={confirm}>Confirm booking</button>
          <button className="btn-ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
