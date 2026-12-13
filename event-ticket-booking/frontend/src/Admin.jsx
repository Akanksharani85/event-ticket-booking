import { useCallback, useEffect, useState } from 'react';
import { api, money, toLocalInput, when } from './api';

const BLANK = { code: '', name: '', venue: '', category: 'concert', dateTime: '', price: '', seatsAvailable: '' };

export default function Admin({ token, notify }) {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(BLANK);
  const [editing, setEditing] = useState(null);
  const load = useCallback(async () => {
    try { setEvents(await api('/api/events', { token })); } catch (e) { notify(e.message, true); }
  }, [token, notify]);
  useEffect(() => { load(); }, [load]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    const body = { code: form.code, name: form.name, venue: form.venue, category: form.category,
      dateTime: new Date(form.dateTime).toISOString(), price: Number(form.price) };
    try {
      if (editing) await api(`/api/events/${editing}`, { method: 'PUT', token, body });
      else await api('/api/events', { method: 'POST', token, body: { ...body, seatsAvailable: Number(form.seatsAvailable) } });
      notify(editing ? 'Event updated' : 'Event added');
      setForm(BLANK); setEditing(null); load();
    } catch (err) { notify(err.message, true); }
  }
  async function remove(ev) {
    if (!window.confirm(`Delete ${ev.name}?`)) return;
    try { await api(`/api/events/${ev.id}`, { method: 'DELETE', token }); notify('Event deleted'); load(); } catch (e) { notify(e.message, true); }
  }
  async function addSeats(ev) {
    const n = Number(window.prompt(`How many seats to add to ${ev.name}?`, '10'));
    if (!n) return;
    try { await api(`/api/events/${ev.id}/add-seats`, { method: 'POST', token, body: { seats: n } }); notify('Seats added'); load(); } catch (e) { notify(e.message, true); }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <form onSubmit={save} className="h-fit space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-lg font-extrabold">{editing ? 'Edit event' : 'Add an event'}</h2>
        {[['code', 'Event code'], ['name', 'Name'], ['venue', 'Venue']].map(([k, l]) => (
          <div key={k}><label className="label">{l}</label><input className="input" required value={form[k]} onChange={set(k)} /></div>
        ))}
        <div><label className="label">Category</label>
          <select className="input" value={form.category} onChange={set('category')}>
            {['concert', 'conference', 'sports', 'theatre'].map((c) => <option key={c}>{c}</option>)}
          </select></div>
        <div><label className="label">Date and time</label><input className="input" type="datetime-local" required value={form.dateTime} onChange={set('dateTime')} /></div>
        <div className="flex gap-2">
          <div className="flex-1"><label className="label">Price (₹)</label><input className="input" type="number" min="0" required value={form.price} onChange={set('price')} /></div>
          {!editing && <div className="flex-1"><label className="label">Seats</label><input className="input" type="number" min="0" required value={form.seatsAvailable} onChange={set('seatsAvailable')} /></div>}
        </div>
        <div className="flex gap-2">
          <button className="btn-primary flex-1">{editing ? 'Save changes' : 'Add event'}</button>
          {editing && <button type="button" className="btn-ghost" onClick={() => { setEditing(null); setForm(BLANK); }}>Cancel</button>}
        </div>
      </form>
      <ul className="space-y-3">
        {events.length === 0 && <li className="rounded-2xl bg-white p-6 text-ink/70">No upcoming events. Add the first one.</li>}
        {events.map((ev) => (
          <li key={ev.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
            <div>
              <p className="font-extrabold">{ev.name} <span className="text-xs font-normal text-ink/50">{ev.code}</span></p>
              <p className="text-sm text-ink/70">{when(ev.dateTime)} at {ev.venue}. {money(ev.price)}, {ev.seatsAvailable} seats</p>
            </div>
            <div className="flex gap-2">
              <button className="btn-ghost" onClick={() => addSeats(ev)}>Add seats</button>
              <button className="btn-ghost" onClick={() => { setEditing(ev.id); setForm({ ...ev, dateTime: toLocalInput(ev.dateTime) }); window.scrollTo({ top: 0 }); }}>Edit</button>
              <button className="btn-danger" onClick={() => remove(ev)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
