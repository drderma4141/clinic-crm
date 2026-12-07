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
    <div className="min-h-screen grid place-items-center bg-gradient-to-br from-indigo-600 to-violet-700 p-4">
      <form onSubmit={login} className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-bold">Clinic CRM</h1>
        <input type="password" placeholder="Password" value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full border rounded-lg px-4 py-2 outline-none focus:ring-2 ring-indigo-500" />
        {err && <p className="text-red-500 text-sm">{err}</p>}
        <button className="w-full bg-indigo-600 text-white py-2 rounded-lg font-medium hover:bg-indigo-700">Login</button>
      </form>
    </div>
  );
}