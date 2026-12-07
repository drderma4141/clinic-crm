import { useState } from 'react';
import { api } from './api';
import Dashboard from './Dashboard';

export default function App() {
  const [authed, setAuthed] = useState(!!localStorage.getItem('token'));
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');

  const login = async (e) => {
    e.preventDefault();
    try {
      const { token } = await api('/api/login', { method: 'POST', body: { password } });
      localStorage.setItem('token', token);
      setAuthed(true);
    } catch (e) { setErr(e.message); }
  };

  if (authed) return <Dashboard onLogout={() => { localStorage.removeItem('token'); setAuthed(false); }} />;

  return (
    <main className="login-shell">
      <form onSubmit={login} className="login-card">
        <img className="brand-mark" src="/dr-derma-logo.png" alt="Dr Derma · Skin, Hair, Laser, Slimming" />
        <h1>Welcome back</h1>
        <p className="login-subtitle">Sign in to your clinic workspace</p>
        <input type="password" placeholder="Enter your password" value={password} required
          onChange={(e) => setPassword(e.target.value)}
          className="field" />
        {err && <p className="mt-2 text-sm text-red-600" role="alert">{err}</p>}
        <button className="gold-button mt-4 w-full py-3">Sign in <span aria-hidden="true">→</span></button>
      </form>
    </main>
  );
}
