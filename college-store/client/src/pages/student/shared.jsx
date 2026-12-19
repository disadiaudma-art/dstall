import { useShop } from '../../store/shop.js';
import { useAuth } from '../../store/auth.js';
import { useCart } from '../../store/cart.js';
import { useUI } from '../../store/ui.js';
import { imgSrc } from '../../lib/api.js';
import { flyToBill } from '../../lib/fly.js';
import { StockBadge } from '../../components/ProductCard.jsx';
import { CountUp, Money, Stamp } from '../../components/ui.jsx';

export function Title({ kicker, children, sub }) {
  return (
    <header className="mb-6">
      <p className="kicker">{kicker}</p>
      <h1 className="h-display mt-1 text-3xl sm:text-4xl">{children}</h1>
      {sub && <p className="mt-1 text-sm text-ink/60">{sub}</p>}
    </header>
  );
}

export function WalletCards({ totals }) {
  const user = useAuth((s) => s.user);
  const settings = useShop((s) => s.settings);
  const pct = Math.min(100, Math.round((user.dues / settings.moneyLimit) * 100));
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="card bg-sun p-5 text-ink">
        <div className="font-mono text-xs uppercase tracking-widest text-ink/60">Wallet</div>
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

export function OrderRow({ p }) {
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
        <div className="flex items-center gap-1 rounded-full bg-coral px-1 text-paper">
          <button className="h-9 w-9 rounded-full text-lg hover:bg-white/15 disabled:opacity-30" disabled={!qty} onClick={() => remove(p._id)} aria-label={`Remove one ${p.name}`}>−</button>
          <span className="w-6 text-center font-mono">{qty}</span>
          <button className="h-9 w-9 rounded-full text-lg hover:bg-white/15 disabled:opacity-30" disabled={qty >= p.stock} onClick={onAdd} aria-label={`Add one ${p.name}`}>+</button>
        </div>
      )}
    </li>
  );
}

/** Bills newest-first, each with the running total of accepted bills up to it. */
export function withRunning(orders) {
  let run = 0;
  const asc = [...orders].reverse().map((o) => {
    if (o.status === 'accepted') run = Math.round((run + o.total) * 100) / 100;
    return { o, run: o.status === 'accepted' ? run : undefined };
  });
  return asc.reverse();
}
