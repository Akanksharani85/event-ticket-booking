import { useCallback, useState } from 'react';
import Admin from './Admin.jsx';
import AuthForm from './AuthForm.jsx';
import Bookings from './Bookings.jsx';
import Events from './Events.jsx';

export default function App() {
  const [session, setSession] = useState(() => JSON.parse(localStorage.getItem('session') || 'null'));
  const [tab, setTab] = useState('events');
  const [toast, setToast] = useState(null);

  const notify = useCallback((msg, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => setToast(null), 3500);
  }, []);
  const onAuth = (s) => { localStorage.setItem('session', JSON.stringify(s)); setSession(s); };
  const logout = () => { localStorage.removeItem('session'); setSession(null); setTab('events'); };

  if (!session) return <AuthForm onAuth={onAuth} />;
  const { token, user } = session;
  const tabs = [['events', 'Events'], ['bookings', 'My bookings'], ...(user.role === 'admin' ? [['admin', 'Manage events']] : [])];

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight">Stubly</h1>
        <nav className="flex flex-wrap items-center gap-1" aria-label="Main">
          {tabs.map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} aria-current={tab === k}
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${tab === k ? 'bg-ink text-white' : 'hover:bg-ink/10'}`}>{l}</button>
          ))}
          <span className="mx-2 hidden text-sm text-ink/60 sm:inline">{user.name}</span>
          <button className="btn-ghost" onClick={logout}>Log out</button>
        </nav>
      </header>
      <main>
        {tab === 'events' && <Events token={token} notify={notify} />}
        {tab === 'bookings' && <Bookings token={token} notify={notify} />}
        {tab === 'admin' && user.role === 'admin' && <Admin token={token} notify={notify} />}
      </main>
      {toast && (
        <div role="status" className={`fixed bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-lg px-4 py-3 text-sm font-semibold text-white shadow-lg ${toast.isError ? 'bg-red-700' : 'bg-ink'}`}>{toast.msg}</div>
      )}
    </div>
  );
}
