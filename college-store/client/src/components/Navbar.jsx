import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useShop } from '../store/shop.js';
import { useAuth } from '../store/auth.js';
import { useCart } from '../store/cart.js';
import { disconnectSocket, connectSocket } from '../lib/socket.js';
import { api, imgSrc } from '../lib/api.js';
import { Money } from './ui.jsx';
import { Modal } from './overlays.jsx';
import { useUI } from '../store/ui.js';

export function Logo({ light = false }) {
  const { storeName, logoUrl, storeOpen } = useShop((s) => s.settings);
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={`${storeName} home`}>
      {logoUrl ? (
        <img src={imgSrc(logoUrl)} alt="" className="h-9 w-9 rounded-xl object-cover" />
      ) : (
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-lg">🏪</span>
      )}
      <span className="flex flex-col leading-none">
        <span className={`font-display text-xl font-black ${light ? 'text-paper' : ''}`}>{storeName}</span>
        <span className={`mt-0.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest ${light ? 'text-paper/60' : 'text-ink/55'}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${storeOpen ? 'bg-pine animate-flicker' : 'bg-brick'}`} />
          {storeOpen ? 'Open' : 'Closed'}
        </span>
      </span>
    </Link>
  );
}

export function Navbar({ overHero = false }) {
  const { role, user, logout } = useAuth();
  const navigate = useNavigate();
  const clearCart = useCart((s) => s.clear);
  const toast = useUI((s) => s.toast);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  const closePassword = () => {
    setPasswordOpen(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) return toast('New passwords do not match.', 'warn');
    setPasswordBusy(true);
    try {
      await api.post('/auth/change-password', { current: currentPassword, next: newPassword });
      toast('Password updated.', 'success');
      closePassword();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setPasswordBusy(false);
    }
  };

  const onLogout = async () => {
    await logout();
    clearCart();
    connectSocket(); // reconnect as guest so live stock keeps flowing
    navigate('/');
  };

  const link = ({ isActive }) => `rounded-full px-3.5 py-2 text-sm font-bold transition ${isActive ? 'bg-ink text-paper' : 'hover:bg-ink/8'}`;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/80 backdrop-blur-md" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-1.5 sm:gap-2">
            {role === 'student' && (
              <>
                <NavLink to="/student" className={link}>My store</NavLink>
                <span className="hidden rounded-full bg-pine/12 px-3 py-2 font-mono text-xs font-medium text-pine sm:inline">
                  Wallet <Money value={user?.walletBalance || 0} />
                </span>
                <button className="btn btn-ghost !px-3 !py-2" onClick={() => setPasswordOpen(true)}>Change password</button>
              </>
            )}
            {role === 'admin' && <NavLink to="/admin" className={link}>Admin</NavLink>}
            {role ? (
              <button className="btn btn-ghost !px-4 !py-2" onClick={onLogout}>Log out</button>
            ) : (
              <Link to="/login" className="btn btn-ink !px-4 !py-2">Student login</Link>
            )}
          </nav>
        </div>
      </header>
      <Modal open={passwordOpen} onClose={closePassword} title="Change your password">
        <form className="space-y-3" onSubmit={changePassword}>
          <div><label className="label" htmlFor="current-password">Current password</label><input id="current-password" className="input" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></div>
          <div><label className="label" htmlFor="new-password">New password (at least 6 characters)</label><input id="new-password" className="input" type="password" autoComplete="new-password" minLength={6} maxLength={128} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></div>
          <div><label className="label" htmlFor="confirm-password">Confirm new password</label><input id="confirm-password" className="input" type="password" autoComplete="new-password" minLength={6} maxLength={128} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required /></div>
          <div className="grid grid-cols-2 gap-2 pt-2">
            <button type="button" className="btn btn-ghost" onClick={closePassword}>Cancel</button>
            <button className="btn btn-coral" disabled={passwordBusy}>{passwordBusy ? 'Saving…' : 'Update password'}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
