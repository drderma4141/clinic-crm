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
      <div className="login-layout">
        <section className="login-visual" aria-label="Dr Derma clinic reception">
          <img src="/clinic-reception.png" alt="Dr Derma clinic reception" />
          <div className="visual-shade" />
          <div className="visual-copy"><span>WELCOME TO DR DERMA</span><h2>Care that brings out your confidence.</h2><p>Skin · Hair · Laser · Slimming</p></div>
        </section>
        <section className="login-side">
          <form onSubmit={login} className="login-card">
            <img className="brand-mark" src="/dr-derma-logo.png" alt="Dr Derma · Skin, Hair, Laser, Slimming" />
            <p className="eyebrow">Clinic workspace</p>
            <h1>Welcome back</h1>
            <p className="login-subtitle">Sign in to manage your patient enquiries.</p>
            <label className="login-label" htmlFor="clinic-password">Password</label>
            <input id="clinic-password" type="password" placeholder="Enter your password" value={password} required
              onChange={(e) => setPassword(e.target.value)}
              className="field" />
            {err && <p className="login-error" role="alert">{err}</p>}
            <button className="gold-button mt-4 w-full py-3">Sign in <span aria-hidden="true">→</span></button>
          </form>
          <p className="login-footnote">A calm, organised workspace for your clinic team.</p>
        </section>
      </div>
    </main>
  );
}
