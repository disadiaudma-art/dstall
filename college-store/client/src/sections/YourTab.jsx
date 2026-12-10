import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../store/auth.js';
import { useShop } from '../store/shop.js';
import { api } from '../lib/api.js';
import { useBus } from '../lib/bus.js';
import { BillCard, PrinterSlot } from '../components/Bill.jsx';
import { CountUp, Money, Skeleton } from '../components/ui.jsx';
import { fmtDay } from '../lib/format.js';

/** Student's tab as a receipt: balance counts up, recent bills print out line by line. */
export function TabReceipt({ orders, totals, limit, mode, compact = false }) {
  const user = useAuth((s) => s.user);
  const accepted = orders.filter((o) => o.status === 'accepted');
  const pct = Math.min(100, Math.round(((totals?.dues ?? user.dues) / limit) * 100));

  return (
    <PrinterSlot className="mx-auto w-full max-w-md">
      <div className="receipt-wrap">
        <div className="receipt p-6 text-[13px]">
          <div className="text-center">
            <div className="font-display text-2xl font-black">{useShop.getState().settings.storeName}</div>
            <div className="text-ink/55">TAB STATEMENT · {fmtDay(new Date())}</div>
          </div>
          <div className="dash my-4" />
          <div className="flex justify-between"><span className="text-ink/60">Name</span><b>{user.name}</b></div>
          <div className="flex justify-between"><span className="text-ink/60">Adm. no</span><b>{user.admissionNo}</b></div>
          <div className="flex justify-between"><span className="text-ink/60">Section</span><b>{user.section}</b></div>
          <div className="dash my-4" />
          <div className="flex items-baseline justify-between text-lg"><span>WALLET</span><CountUp value={user.walletBalance} className="font-bold text-pine" /></div>
          <div className="mt-2 flex items-baseline justify-between text-lg"><span>DUES</span><CountUp value={user.dues} className="font-bold text-brick" /></div>
          {mode === 'dues' && (
            <>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-ink/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Credit limit used">
                <motion.div className={`h-full ${pct >= 90 ? 'bg-brick' : pct >= 60 ? 'bg-ochre' : 'bg-pine'}`} initial={{ width: 0 }} whileInView={{ width: `${pct}%` }} viewport={{ once: true }} transition={{ duration: 1.2, delay: 0.8 }} />
              </div>
              <div className="mt-1 text-right text-ink/55">limit <Money value={limit} /></div>
            </>
          )}
          {!compact && <div className="dash my-4" />}
          {accepted.slice(0, compact ? 4 : 8).map((o, i) => (
            <motion.div key={o._id} initial={{ opacity: 0, x: -10 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 1 + i * 0.12 }} className="mt-2">
              <div className="flex justify-between"><span className="text-ink/55">{fmtDay(o.createdAt)}</span><Money value={o.total} /></div>
              <div className="truncate text-ink/70">{o.items.map((it) => `${it.qty}× ${it.name}`).join(', ')}</div>
            </motion.div>
          ))}
          {accepted.length === 0 && <p className="mt-3 text-center text-ink/55">No bills yet. Your first order will print here.</p>}
          <div className="dash my-4" />
          <p className="text-center text-ink/50">*** THANK YOU · COME AGAIN ***</p>
        </div>
      </div>
    </PrinterSlot>
  );
}

/** Home page chapter 3. Guests see an invitation; students see their live receipt. */
export default function YourTab() {
  const role = useAuth((s) => s.role);
  const settings = useShop((s) => s.settings);
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    if (role !== 'student') return;
    api.get('/orders/mine').then(setData).catch(() => {});
  }, [role]);
  useEffect(load, [load]);
  useBus('order:updated', load);

  return (
    <section id="chapter-3" className="relative overflow-hidden bg-ink px-4 py-20 text-paper sm:px-6 sm:py-28" aria-labelledby="tab-title">
      <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="kicker !text-ochre">Chapter 03 · Your tab, your story</p>
          <h2 id="tab-title" className="h-display mt-3 text-[clamp(2.1rem,6vw,4.2rem)]">
            Every bite, <span className="text-coral">on the record.</span>
          </h2>
          <p className="mt-4 max-w-md text-paper/70">
            Balance, dues and every bill you have ever run up, printed fresh each time you scroll by. No surprises at month end.
          </p>
          {role !== 'student' && (
            <Link to="/login" className="btn btn-coral mt-7 !px-7 !py-3.5 text-base">
              {role === 'admin' ? 'Students see their receipt here' : 'Log in to print your receipt'}
            </Link>
          )}
        </div>
        <div>
          {role === 'student' ? (
            data ? (
              <TabReceipt orders={data.orders} totals={data.totals} limit={settings.moneyLimit} mode={settings.paymentMode} compact />
            ) : (
              <Skeleton className="mx-auto h-96 w-full max-w-md !bg-white/10" />
            )
          ) : (
            <div className="mx-auto max-w-md rounded-3xl border-2 border-dashed border-paper/25 p-10 text-center text-paper/60">
              <div className="text-5xl">🧾</div>
              <p className="mt-3">Your receipt prints here once you log in.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
