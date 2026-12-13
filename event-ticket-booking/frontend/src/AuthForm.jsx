import { useState } from 'react';
import { api } from './api';

export default function AuthForm({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ name: '', email: '', password: '', adminSecret: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      const body = mode === 'login' ? { email: f.email, password: f.password }
        : { name: f.name, email: f.email, password: f.password, ...(f.adminSecret ? { adminSecret: f.adminSecret } : {}) };
      onAuth(await api(`/api/auth/${mode}`, { method: 'POST', body }));
    } catch (err) { setError(err.message); }
  }

  return (
    <div className="mx-auto grid min-h-screen max-w-5xl items-center gap-10 p-6 md:grid-cols-2">
      <div>
        <h1 className="text-5xl font-extrabold leading-tight tracking-tight md:text-6xl">Your seat is waiting.</h1>
        <p className="mt-4 max-w-sm text-lg text-ink/70">Find concerts, matches, talks and plays near you, and book in a few taps.</p>
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-6 shadow-xl shadow-ink/10">
        <div className="flex gap-2 rounded-lg bg-mist p-1">
          {['login', 'register'].map((m) => (
            <button type="button" key={m} onClick={() => setMode(m)}
              className={`flex-1 rounded-md py-2 text-sm font-semibold ${mode === m ? 'bg-white shadow' : 'text-ink/60'}`}>
              {m === 'login' ? 'Log in' : 'Create account'}
            </button>
          ))}
        </div>
        {mode === 'register' && <div><label className="label">Name</label><input className="input" required value={f.name} onChange={set('name')} /></div>}
        <div><label className="label">Email</label><input className="input" type="email" required value={f.email} onChange={set('email')} /></div>
        <div><label className="label">Password (6+ characters)</label><input className="input" type="password" required minLength={6} value={f.password} onChange={set('password')} /></div>
        {mode === 'register' && <div><label className="label">Admin code (optional)</label><input className="input" value={f.adminSecret} onChange={set('adminSecret')} /></div>}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full">{mode === 'login' ? 'Log in' : 'Create account'}</button>
      </form>
    </div>
  );
}
