import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../store/auth.js';
import { useShop } from '../store/shop.js';
import { connectSocket } from '../lib/socket.js';
import { Logo } from '../components/Navbar.jsx';

export default function Login() {
  const { role, login } = useAuth();
  const storeName = useShop((s) => s.settings.storeName);
  const navigate = useNavigate();
  const loc = useLocation();
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (role) return <Navigate to={role === 'admin' ? '/admin' : '/student'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const r = await login(id.trim(), pw);
      connectSocket(); // reconnect so the socket carries the new session cookie
      const from = loc.state?.from;
      navigate(r === 'admin' ? '/admin' : from && from.startsWith('/student') ? from : '/student', { replace: true });
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-[100svh] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-coral to-brick p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo light />
        <div>
          <p className="kicker !text-sun">Welcome back</p>
          <h1 className="h-display mt-3 text-6xl">The shutter is <span className="text-sun">up.</span></h1>
          <p className="mt-4 max-w-sm text-white/85">Log in with the admission number and password the stall issued you.</p>
        </div>
        <div className="flex gap-3 text-4xl" aria-hidden>
          {['🍬', '🍫', '🥨', '🍪', '🍮', '🥤'].map((e, i) => (
            <motion.span key={e} animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 2.4, delay: i * 0.25 }}>{e}</motion.span>
          ))}
        </div>
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-sun/40 blur-3xl" />
      </div>

      <div className="flex items-center justify-center px-5 py-10">
        <motion.form onSubmit={submit} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h2 className="font-display text-4xl font-black">Log in</h2>
          <p className="mt-1 text-sm text-ink/60">to {storeName}. There is no sign-up; the admin creates your account.</p>
          {loc.state?.reason === 'order' && <p className="mt-4 rounded-xl bg-ochre/15 px-3 py-2 text-sm font-bold text-ochre">Log in to place your order.</p>}

          <label className="label mt-7" htmlFor="adm">Admission number</label>
          <input id="adm" className="input" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoCapitalize="characters" placeholder="e.g. ADM1001" required />
          <label className="label mt-4" htmlFor="pw">Password</label>
          <div className="relative">
            <input id="pw" className="input pr-16" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-ink/55" onClick={() => setShow((s) => !s)}>{show ? 'Hide' : 'Show'}</button>
          </div>
          {err && <p role="alert" className="mt-4 rounded-xl bg-brick/10 px-3 py-2 text-sm font-bold text-brick">{err}</p>}
          <button className="btn btn-coral mt-6 w-full py-3.5 text-base" disabled={busy}>{busy ? 'Checking…' : 'Enter the store'}</button>
          <Link to="/" className="mt-5 block text-center text-sm font-bold text-ink/55 hover:text-ink">← Back to home</Link>
        </motion.form>
      </div>
    </div>
  );
}
