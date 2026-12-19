import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../store/auth.js';
import { useShop } from '../store/shop.js';
import { useCart } from '../store/cart.js';
import { connectSocket } from '../lib/socket.js';
import { imgSrc } from '../lib/api.js';
import { Icon } from './icons.jsx';
import { Modal } from './overlays.jsx';

const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || '?';

function BrandMark() {
  const { storeName, logoUrl, storeOpen } = useShop((s) => s.settings);
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label={`${storeName} home`}>
      <img src={logoUrl ? imgSrc(logoUrl) : '/logo.png'} alt="" className="h-10 w-10 object-contain" />
      <span className="flex flex-col leading-none">
        <span className="font-display text-lg font-black text-brick sm:text-xl">{storeName}</span>
        <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-ink/55">
          <span className={`h-1.5 w-1.5 rounded-full ${storeOpen ? 'animate-flicker bg-pine' : 'bg-brick'}`} />
          {storeOpen ? 'Open' : 'Closed'}
        </span>
      </span>
    </Link>
  );
}

/** "Search pages" box: jump to any page of the current area. */
function PageSearch({ items }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const results = useMemo(() => {
    const n = q.trim().toLowerCase();
    if (!n) return items;
    return items.filter((i) => `${i.label} ${i.keywords || ''}`.toLowerCase().includes(n));
  }, [q, items]);

  const go = (to) => {
    navigate(to);
    setQ('');
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <div className="flex items-center gap-2 rounded-xl border border-ink/10 bg-cream/70 px-3.5 py-2.5 focus-within:border-coral focus-within:bg-white focus-within:ring-2 focus-within:ring-coral/25">
        <Icon name="search" size={18} className="text-ink/50" />
        <input
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) go(results[0].to);
            if (e.key === 'Escape') { setOpen(false); e.currentTarget.blur(); }
          }}
          placeholder="Search pages"
          aria-label="Search pages"
          className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink/45"
        />
      </div>
      {open && (
        <ul className="absolute inset-x-0 top-[calc(100%+6px)] z-50 max-h-72 overflow-y-auto rounded-xl border border-ink/10 bg-white p-1.5 shadow-lift" role="listbox">
          {results.length === 0 && <li className="px-3 py-2 text-sm text-ink/50">No matching page</li>}
          {results.map((i) => (
            <li key={i.to}>
              <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-bold hover:bg-cream" onClick={() => go(i.to)}>
                <Icon name={i.icon} size={18} className="text-coral" />
                {i.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function UserMenu({ onLogout, accountTo }) {
  const { role, user } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);

  const name = user?.name || 'Account';
  const code = role === 'student' ? user?.admissionNo : user?.username;

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2.5 rounded-full p-1 pr-2 hover:bg-cream sm:pr-3" aria-haspopup="menu" aria-expanded={open}>
        <span className="grid h-10 w-10 place-items-center rounded-full bg-coral font-bold text-white">{initials(name)}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block max-w-[11rem] truncate text-sm font-bold">{name}</span>
          <span className="block text-xs text-ink/60">
            <span className="capitalize">{role}</span> · <b className="text-ochre">{code}</b>
          </span>
        </span>
        <Icon name="chevron" size={16} className="hidden text-ink/50 sm:block" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-[calc(100%+6px)] z-50 w-56 rounded-xl border border-ink/10 bg-white p-1.5 shadow-lift">
          <div className="border-b border-ink/10 px-3 py-2 sm:hidden">
            <div className="truncate text-sm font-bold">{name}</div>
            <div className="text-xs text-ink/60"><span className="capitalize">{role}</span> · {code}</div>
          </div>
          {accountTo && (
            <button role="menuitem" className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-bold hover:bg-cream" onClick={() => { setOpen(false); navigate(accountTo); }}>
              <Icon name="user" size={18} className="text-coral" /> Account
            </button>
          )}
          <button role="menuitem" className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-bold text-brick hover:bg-brick/10" onClick={onLogout}>
            <Icon name="logout" size={18} /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * The logged-in app frame: top header, dark left sidebar on desktop, bottom tab bar on phones.
 * items: [{ to, label, icon, end?, badge?, keywords? }]
 */
export default function AppShell({ items, accountTo, children }) {
  const { logout } = useAuth();
  const clearCart = useCart((s) => s.clear);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);

  const onLogout = async () => {
    setMore(false);
    await logout();
    clearCart();
    connectSocket(); // reconnect as a guest
    navigate('/');
  };

  const MAX = 5;
  const inBar = items.length <= MAX ? items : items.slice(0, MAX - 1);
  const overflow = items.length <= MAX ? [] : items.slice(MAX - 1);
  const overflowActive = overflow.some((i) => (i.end ? pathname === i.to : pathname.startsWith(i.to)));

  return (
    <div className="min-h-[100svh] bg-paper">
      <header className="sticky top-0 z-40 border-b border-ink/10 bg-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="flex h-16 items-center gap-3 px-3 sm:px-5">
          <BrandMark />
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden w-72 md:block"><PageSearch items={items} /></div>
            <UserMenu onLogout={onLogout} accountTo={accountTo} />
          </div>
        </div>
      </header>

      {/* desktop sidebar */}
      <nav aria-label="Main" className="fixed bottom-0 left-0 top-16 z-30 hidden w-24 flex-col items-center gap-1 overflow-y-auto bg-ink py-4 md:flex no-scrollbar" style={{ top: 'calc(4rem + env(safe-area-inset-top))' }}>
        {items.map((i) => (
          <NavLink
            key={i.to}
            to={i.to}
            end={i.end}
            className={({ isActive }) => `relative flex w-[76px] flex-col items-center gap-1.5 rounded-2xl px-1 py-3 text-[11px] font-bold transition ${isActive ? 'bg-coral text-white shadow-card' : 'text-paper/70 hover:bg-white/10 hover:text-paper'}`}
          >
            <Icon name={i.icon} size={24} />
            {i.label}
            {i.badge > 0 && <span className="absolute right-2 top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-sun px-1 font-mono text-[10px] font-bold text-ink">{i.badge}</span>}
          </NavLink>
        ))}
      </nav>

      <main className="md:pl-24">
        <div key={pathname} className="page-in mx-auto max-w-7xl px-4 py-6 pb-28 sm:px-6 md:pb-10">{children}</div>
      </main>

      {/* mobile bottom bar */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-white md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="grid" style={{ gridTemplateColumns: `repeat(${inBar.length + (overflow.length ? 1 : 0)}, minmax(0, 1fr))` }}>
          {inBar.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold transition ${isActive ? 'text-coral' : 'text-ink/55'}`}>
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-coral" />}
                  <span className="relative">
                    <Icon name={i.icon} size={24} />
                    {i.badge > 0 && <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-coral px-1 font-mono text-[9px] font-bold text-white">{i.badge}</span>}
                  </span>
                  {i.label}
                </>
              )}
            </NavLink>
          ))}
          {overflow.length > 0 && (
            <button onClick={() => setMore(true)} className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold ${overflowActive ? 'text-coral' : 'text-ink/55'}`} aria-haspopup="dialog">
              {overflowActive && <span className="absolute inset-x-5 top-0 h-0.5 rounded-full bg-coral" />}
              <Icon name="dots" size={24} />
              More
            </button>
          )}
        </div>
      </nav>

      <Modal open={more} onClose={() => setMore(false)} title="More">
        <ul className="space-y-1.5">
          {overflow.map((i) => (
            <li key={i.to}>
              <Link to={i.to} onClick={() => setMore(false)} className="flex items-center gap-3 rounded-xl bg-white px-4 py-3.5 font-bold shadow-card">
                <Icon name={i.icon} size={22} className="text-coral" /> {i.label}
              </Link>
            </li>
          ))}
          <li>
            <button onClick={onLogout} className="flex w-full items-center gap-3 rounded-xl bg-brick/10 px-4 py-3.5 font-bold text-brick">
              <Icon name="logout" size={22} /> Log out
            </button>
          </li>
        </ul>
      </Modal>
    </div>
  );
}
