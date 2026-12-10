import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useShop } from '../store/shop.js';
import { useAuth } from '../store/auth.js';
import { useCart } from '../store/cart.js';
import { disconnectSocket, connectSocket } from '../lib/socket.js';
import { imgSrc } from '../lib/api.js';
import { Money } from './ui.jsx';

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

  const onLogout = async () => {
    await logout();
    clearCart();
    connectSocket(); // reconnect as guest so live stock keeps flowing
    navigate('/');
  };

  const link = ({ isActive }) => `rounded-full px-3.5 py-2 text-sm font-bold transition ${isActive ? 'bg-ink text-paper' : 'hover:bg-ink/8'}`;

  return (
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
  );
}
