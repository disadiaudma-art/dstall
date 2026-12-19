import { useCallback, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { useShop } from '../store/shop.js';
import { useAuth } from '../store/auth.js';
import { useCart, cartLines } from '../store/cart.js';
import { useUI } from '../store/ui.js';
import { api, imgSrc } from '../lib/api.js';
import { LIMIT_MESSAGE, overLimit, fmtDate } from '../lib/format.js';
import { useBus } from '../lib/bus.js';
import { CountUp, Money, Stamp } from './ui.jsx';
import { Modal } from './overlays.jsx';

/** The live bill: +/- quantities, count-up total, limit guard, and a stamped result receipt. */
export function BillPanel({ onDone }) {
  const products = useShop((s) => s.products);
  const settings = useShop((s) => s.settings);
  const user = useAuth((s) => s.user);
  const { items, add, remove, clear } = useCart();
  const { lines, total, count } = cartLines(items, products);
  const showLimit = useUI((s) => s.showLimit);
  const toast = useUI((s) => s.toast);
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState(null);

  const blocked = overLimit(user, total, settings);
  const limitInfo = () => ({
    mode: settings.paymentMode,
    limit: settings.moneyLimit,
    dues: user.dues,
    walletBalance: user.walletBalance,
    total,
    projected: settings.paymentMode === 'wallet' ? user.walletBalance - total : user.dues + total
  });

  useBus(
    'order:updated',
    useCallback((o) => setPlaced((p) => (p && p._id === o._id ? { ...p, ...o } : p)), [])
  );

  const place = async () => {
    if (!settings.storeOpen) return toast('The store is closed right now.', 'warn');
    if (blocked) return showLimit(limitInfo());
    setBusy(true);
    try {
      const order = await api.post('/orders', { items: lines.map((l) => ({ productId: l.product._id, qty: l.qty })) });
      setPlaced(order);
      clear();
    } catch (e) {
      // The server is the authority: it can reject even when the browser thought the order was fine.
      if (e.code === 'LIMIT_EXCEEDED') showLimit(e.details);
      else toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (placed) {
    const stampText = placed.status === 'accepted' ? 'ACCEPTED' : placed.status === 'rejected' ? 'REJECTED' : 'SENT';
    return (
      <div className="receipt-wrap">
        <div className="receipt p-5 text-[13px]">
          <div className="text-center">
            <div className="font-display text-xl font-black">{settings.storeName}</div>
            <div className="text-ink/55">{placed.billNo} · {fmtDate(placed.createdAt)}</div>
          </div>
          <div className="dash my-3" />
          {placed.items.map((it, i) => (
            <div key={i} className="flex justify-between py-0.5">
              <span>{it.qty} × {it.name}</span>
              <Money value={it.qty * it.price} />
            </div>
          ))}
          <div className="dash my-3" />
          <div className="flex justify-between text-lg font-bold"><span>TOTAL</span><CountUp value={placed.total} /></div>
          <div className="my-6 flex min-h-[64px] items-center justify-center">
            <Stamp key={stampText} text={stampText} size="text-3xl" />
          </div>
          <p className="text-center text-ink/60">
            {placed.status === 'pending' && 'Waiting for the stall to accept your order…'}
            {placed.status === 'accepted' && 'Your order is accepted. Collect it at the stall!'}
            {placed.status === 'rejected' && (placed.rejectReason || 'The stall could not take this order.')}
          </p>
          <button className="btn btn-ink mt-5 w-full" onClick={() => { setPlaced(null); onDone?.(); }}>
            {placed.status === 'pending' ? 'Keep shopping' : 'Done'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-end justify-between">
        <h3 className="font-display text-2xl font-black">Your bill</h3>
        {count > 0 && <button className="text-xs font-bold uppercase tracking-wider text-ink/50 hover:text-brick" onClick={clear}>Clear</button>}
      </div>

      {lines.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/15 p-8 text-center text-ink/55">
          <span className="text-4xl">🧾</span>
          <p className="text-sm">Nothing here yet. Add something from the shelves and it will fly in.</p>
        </div>
      ) : (
        <ul className="flex-1 space-y-2 overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {lines.map(({ product: p, qty }) => (
              <motion.li
                key={p._id}
                layout
                initial={{ opacity: 0, x: 40, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -40, height: 0, marginBottom: 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className="flex items-center gap-3 rounded-xl bg-white p-2 shadow-card"
              >
                <img src={imgSrc(p.image)} alt="" className="h-12 w-12 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-bold">{p.name}</div>
                  <div className="font-mono text-xs text-ink/55"><Money value={p.price} /> each</div>
                </div>
                <div className="flex items-center gap-1 rounded-full bg-cream px-1">
                  <button className="h-7 w-7 rounded-full hover:bg-ink/10" onClick={() => remove(p._id)} aria-label={`Remove one ${p.name}`}>−</button>
                  <span className="w-5 text-center font-mono text-sm">{qty}</span>
                  <button className="h-7 w-7 rounded-full hover:bg-ink/10 disabled:opacity-30" disabled={qty >= p.stock} onClick={() => add(p._id, p.stock)} aria-label={`Add one ${p.name}`}>+</button>
                </div>
                <Money value={p.price * qty} className="w-14 text-right font-mono text-sm font-medium" />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <div className="mt-4 space-y-3 border-t-2 border-dashed border-ink/20 pt-4">
        <div className="flex items-baseline justify-between text-3xl font-black">
          <span className="font-display">Total</span>
          <CountUp value={total} />
        </div>
        {settings.paymentMode === 'dues' && user && (
          <div className="text-xs text-ink/60">
            Dues <Money value={user.dues} /> + this order <Money value={total} /> = <b className={blocked ? 'text-brick' : ''}><Money value={user.dues + total} /></b> / limit <Money value={settings.moneyLimit} />
          </div>
        )}
        {blocked && count > 0 && (
          <div role="alert" className="rounded-xl bg-brick/10 px-3 py-2 text-sm font-bold text-brick">⛔ {LIMIT_MESSAGE}</div>
        )}
        <button className={`btn w-full py-3.5 text-base ${blocked ? 'btn-danger' : 'btn-coral'}`} disabled={count === 0 || busy || !settings.storeOpen} onClick={place}>
          {!settings.storeOpen ? 'Store is closed' : busy ? 'Sending…' : blocked ? 'See why' : `Place order · ${count} item${count === 1 ? '' : 's'}`}
        </button>
      </div>
    </div>
  );
}

/** Floating bill button + slide-up sheet. data-bill-target is where items fly to. */
export function BillDock() {
  const products = useShop((s) => s.products);
  const items = useCart((s) => s.items);
  const open = useCart((s) => s.open);
  const setOpen = useCart((s) => s.setOpen);
  const role = useAuth((s) => s.role);
  const { total, count } = cartLines(items, products);
  const onPortal = useLocation().pathname === '/student/order';
  if (role !== 'student') return null;

  return (
    <>
      <AnimatePresence>
        {(count > 0 || open) && (
          <motion.button
            data-bill-target
            data-portal={onPortal}
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            onClick={() => setOpen(true)}
            className={`fixed bottom-20 right-4 z-50 md:bottom-4 flex items-center gap-3 rounded-full bg-coral px-5 py-3.5 text-paper shadow-lift ${onPortal ? 'lg:hidden' : ''}`}
            style={{ paddingBottom: 'calc(0.875rem + env(safe-area-inset-bottom))' }}
            aria-label="Open your bill"
          >
            <span className="relative text-xl">🧾<span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-sun px-1 font-mono text-ink text-[11px] font-bold">{count}</span></span>
            <CountUp value={total} className="font-mono text-base font-medium" />
          </motion.button>
        )}
      </AnimatePresence>
      <Modal open={open} onClose={() => setOpen(false)}>
        <div className="-mt-1 min-h-[50vh]">
          <BillPanel onDone={() => setOpen(false)} />
        </div>
      </Modal>
    </>
  );
}
