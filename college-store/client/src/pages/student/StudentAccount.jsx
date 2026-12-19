import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/auth.js';
import { useCart } from '../../store/cart.js';
import { useUI } from '../../store/ui.js';
import { api } from '../../lib/api.js';
import { connectSocket } from '../../lib/socket.js';
import { Title } from './shared.jsx';

export default function StudentAccount() {
  const { user, logout } = useAuth();
  const clearCart = useCart((s) => s.clear);
  const toast = useUI((s) => s.toast);
  const navigate = useNavigate();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);

  const change = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/auth/change-password', { current: cur, next });
      toast('Password changed.', 'success');
      setCur(''); setNext('');
    } catch (err) {
      toast(err.message || 'Could not change password.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const out = async () => {
    await logout();
    clearCart();
    connectSocket();
    navigate('/');
  };

  const rows = [['Name', user.name], ['Admission no.', user.admissionNo], ['Section', user.section]];

  return (
    <>
      <Title kicker="Profile">Account</Title>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <dl className="divide-y divide-ink/10">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-3"><dt className="text-ink/60">{k}</dt><dd className="font-bold">{v}</dd></div>
            ))}
          </dl>
        </section>
        <form onSubmit={change} className="card space-y-3 p-5">
          <h2 className="font-display text-xl font-black">Change password</h2>
          <div><label className="label" htmlFor="cur">Current password</label><input id="cur" type="password" className="input" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required /></div>
          <div><label className="label" htmlFor="nxt">New password (min 6)</label><input id="nxt" type="password" className="input" value={next} onChange={(e) => setNext(e.target.value)} minLength={6} autoComplete="new-password" required /></div>
          <button className="btn btn-coral" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
        </form>
      </div>
      <button onClick={out} className="btn btn-danger mt-6">Log out</button>
    </>
  );
}
