import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navbar } from '../components/Navbar.jsx';
import { useShop } from '../store/shop.js';
import { useAuth } from '../store/auth.js';
import { useCart } from '../store/cart.js';
import { api, imgSrc } from '../lib/api.js';
import { useBus } from '../lib/bus.js';
import { BillPanel } from '../components/BillPanel.jsx';
import { BillCard } from '../components/Bill.jsx';
import { StockBadge } from '../components/ProductCard.jsx';
import { CountUp, Money, Skeleton, Stamp } from '../components/ui.jsx';
import { flyToBill } from '../lib/fly.js';
import { useUI } from '../store/ui.js';

function Wallet({ totals }) {
  const user = useAuth((s) => s.user);
  const settings = useShop((s) => s.settings);
  const pct = Math.min(100, Math.round((user.dues / settings.moneyLimit) * 100));
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="card bg-pine p-5 text-white">
        <div className="font-mono text-xs uppercase tracking-widest text-white/70">Wallet</div>
        <CountUp value={user.walletBalance} className="mt-1 block font-display text-4xl font-black" />
      </div>
      <div className="card p-5">
        <div className="font-mono text-xs uppercase tracking-widest text-ink/55">Dues</div>
        <CountUp value={user.dues} className="mt-1 block font-display text-4xl font-black text-brick" />
        {settings.paymentMode === 'dues' && (
          <>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10"><div className={`h-full transition-all duration-700 ${pct >= 90 ? 'bg-brick' : pct >= 60 ? 'bg-ochre' : 'bg-pine'}`} style={{ width: `${pct}%` }} /></div>
            <div className="mt-1 text-xs text-ink/55"><Money value={user.dues} /> of <Money value={settings.moneyLimit} /> limit</div>
          </>
        )}
      </div>
      <div className="card p-5">
        <div className="font-mono text-xs uppercase tracking-widest text-ink/55">Total spent</div>
        <CountUp value={totals?.spent ?? 0} className="mt-1 block font-display text-4xl font-black" />
        <div className="mt-3 text-xs text-ink/55">{totals?.pending ?? 0} order(s) waiting</div>
      </div>
    </div>
  );
}

function OrderRow({ p }) {
  const qty = useCart((s) => s.items[p._id] || 0);
  const { add, remove } = useCart();
  const storeOpen = useShop((s) => s.settings.storeOpen);
  const toast = useUI((s) => s.toast);
  const out = p.stock <= 0;
  const onAdd = (e) => {
    if (!storeOpen) return toast('The store is closed right now.', 'warn');
    if (!add(p._id, p.stock)) return toast(`Only ${p.stock} of ${p.name} available.`, 'warn');
    flyToBill(e.currentTarget.closest('[data-row]').querySelector('img'));
  };
  return (
    <li data-row className={`flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-card ${out ? 'opacity-55 grayscale' : ''}`}>
      <div className="relative">
        <img src={imgSrc(p.image)} alt="" className="h-16 w-16 rounded-xl object-cover" />
        {out && <div className="absolute inset-0 grid place-items-center"><Stamp text="SOLD OUT" size="text-[9px]" animateIn={false} /></div>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-bold">{p.name}</div>
        <div className="flex flex-wrap items-center gap-2"><Money value={p.price} className="font-mono text-sm text-pine" /><StockBadge product={p} /></div>
      </div>
      {out ? (
        <span className="px-3 text-xs font-bold text-brick">Out of stock</span>
      ) : (
        <div className="flex items-center gap-1 rounded-full bg-ink px-1 text-paper">
          <button className="h-9 w-9 rounded-full text-lg hover:bg-white/15 disabled:opacity-30" disabled={!qty} onClick={() => remove(p._id)} aria-label={`Remove one ${p.name}`}>−</button>
          <span className="w-6 text-center font-mono">{qty}</span>
          <button className="h-9 w-9 rounded-full text-lg hover:bg-white/15 disabled:opacity-30" disabled={qty >= p.stock} onClick={onAdd} aria-label={`Add one ${p.name}`}>+</button>
        </div>
      )}
    </li>
  );
}

export default function StudentPortal() {
  const user = useAuth((s) => s.user);
  const setUser = useAuth((s) => s.setUser);
  const { products, loading, load, settings } = useShop();
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');

  useEffect(() => { if (loading) load(); }, [loading, load]);

  const refresh = useCallback(() => {
    api.get('/orders/mine').then(setData).catch(() => {});
    api.get('/auth/me').then((r) => r.role === 'student' && setUser(r.user)).catch(() => {});
  }, [setUser]);
  useEffect(refresh, [refresh]);
  useBus('order:updated', refresh);

  const list = useMemo(
    () => products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(a.stock <= 0) - Number(b.stock <= 0)),
    [products, q]
  );

  // running total of accepted bills, oldest to newest, shown on each bill card
  const history = useMemo(() => {
    if (!data) return [];
    let run = 0;
    const asc = [...data.orders].reverse().map((o) => {
      if (o.status === 'accepted') run = Math.round((run + o.total) * 100) / 100;
      return { o, run: o.status === 'accepted' ? run : undefined };
    });
    return asc.reverse();
  }, [data]);

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <p className="kicker">Student portal</p>
        <h1 className="h-display mt-2 text-4xl sm:text-5xl">Hi, {user.name.split(' ')[0]}.</h1>
        <p className="mt-1 text-sm text-ink/60">{user.admissionNo} · Section {user.section}</p>
        {!settings.storeOpen && <div role="status" className="mt-4 rounded-2xl bg-brick/10 p-4 font-bold text-brick">The store is closed right now, so new orders are paused.</div>}

        <div className="mt-6"><Wallet totals={data?.totals} /></div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_380px]">
          <section aria-labelledby="order-h">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="order-h" className="font-display text-3xl font-black">Order directly</h2>
              <input className="input !w-full sm:!w-60" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
            </div>
            <ul className="space-y-2.5">
              {loading ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[84px]" />) : list.map((p) => <OrderRow key={p._id} p={p} />)}
            </ul>
          </section>
          <aside className="lg:sticky lg:top-20 lg:self-start">
            <div className="card hidden p-5 lg:block"><BillPanel /></div>
          </aside>
        </div>

        <section className="mt-14" aria-labelledby="hist-h">
          <div className="mb-5 flex items-end justify-between">
            <h2 id="hist-h" className="font-display text-3xl font-black">Your bills</h2>
            {data && <div className="text-right text-sm text-ink/60">Running total <b className="font-mono text-ink"><Money value={data.totals.spent} /></b></div>}
          </div>
          {!data ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-60" />)}</div>
          ) : history.length === 0 ? (
            <p className="rounded-2xl border-2 border-dashed border-ink/15 p-10 text-center text-ink/55">No bills yet. Your first order will show up here.</p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {history.map(({ o, run }, i) => <BillCard key={o._id} order={o} running={run} animate index={i} />)}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
