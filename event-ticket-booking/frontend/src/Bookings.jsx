import { useCallback, useEffect, useState } from 'react';
import { api, money, when } from './api';

export default function Bookings({ token, notify }) {
  const [rows, setRows] = useState(null);
  const load = useCallback(async () => {
    try { setRows(await api('/api/bookings/me', { token })); } catch (e) { notify(e.message, true); }
  }, [token, notify]);
  useEffect(() => { load(); }, [load]);

  async function cancel(b) {
    if (!window.confirm(`Cancel ${b.tickets} ticket(s) for ${b.eventName}?`)) return;
    try { await api(`/api/bookings/${b.id}/cancel`, { method: 'POST', token }); notify('Booking cancelled'); load(); }
    catch (e) { notify(e.message, true); }
  }

  if (rows === null) return <p className="text-ink/60">Loading your bookings…</p>;
  if (!rows.length) return <p className="rounded-2xl bg-white p-8 text-center text-ink/70">You haven't booked anything yet. Pick an event on the Events tab.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((b) => (
        <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <div>
            <p className="font-extrabold">{b.eventName} <span className="text-xs font-normal text-ink/50">{b.eventCode}</span></p>
            <p className="text-sm text-ink/70">{when(b.eventDateTime)} at {b.venue}</p>
            <p className="text-sm">{b.tickets} ticket(s), {money(b.totalPrice)}. Booked {when(b.bookedAt)}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${b.status === 'confirmed' ? 'bg-emerald-100 text-emerald-800' : 'bg-ink/10 text-ink/60'}`}>{b.status}</span>
            {b.canCancel && <button className="btn-danger" onClick={() => cancel(b)}>Cancel</button>}
          </div>
        </li>
      ))}
    </ul>
  );
}
