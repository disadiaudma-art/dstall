import { useEffect, useMemo, useState } from 'react';
import { api, imgSrc } from '../../lib/api.js';
import { useShop } from '../../store/shop.js';
import { useUI } from '../../store/ui.js';
import { CountUp, Money, Stamp } from '../../components/ui.jsx';
import { LIMIT_MESSAGE, overLimit } from '../../lib/format.js';
import { StockBadge } from '../../components/ProductCard.jsx';
import BulkCalculator from './BulkCalculator.jsx';
import BulkTyping from './BulkTyping.jsx';

const MODES = [
  { id: 'single', label: 'Counter bill', hint: 'One student, tap items' },
  { id: 'calc', label: 'Bulk · Calculator', hint: 'Key in amounts, submit a batch' },
  { id: 'typing', label: 'Bulk · Typing', hint: 'Type or paste one bill per line' }
];

export default function Billing() {
  const [mode, setMode] = useState(() => {
    try { return sessionStorage.getItem('billingMode') || 'single'; } catch { return 'single'; }
  });
  const pick = (m) => {
    setMode(m);
    try { sessionStorage.setItem('billingMode', m); } catch { /* storage unavailable: fine */ }
  };
  return (
    <div>
      <div role="tablist" aria-label="Billing mode" className="no-scrollbar mb-6 flex gap-2 overflow-x-auto">
        {MODES.map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={mode === m.id}
            onClick={() => pick(m.id)}
            className={`shrink-0 rounded-2xl border px-4 py-2.5 text-left transition ${mode === m.id ? 'border-coral bg-coral text-white' : 'border-ink/15 bg-white hover:border-ink/40'}`}
          >
            <div className="text-sm font-bold">{m.label}</div>
            <div className={`text-[11px] ${mode === m.id ? 'text-white/80' : 'text-ink/50'}`}>{m.hint}</div>
          </button>
        ))}
      </div>
      {mode === 'single' && <CounterBill />}
      {mode === 'calc' && (
        <section aria-labelledby="bc-h">
          <h2 id="bc-h" className="font-display text-3xl font-black">Bulk billing · Calculator</h2>
          <p className="mb-5 text-sm text-ink/60">Work out each student’s amount on the keypad, add it to the batch, then submit everything at once.</p>
          <BulkCalculator />
        </section>
      )}
      {mode === 'typing' && (
        <section aria-labelledby="bt-h">
          <h2 id="bt-h" className="font-display text-3xl font-black">Bulk billing · Typing</h2>
          <p className="mb-5 text-sm text-ink/60">Type or paste one bill per line. Each line is checked live before you submit.</p>
          <BulkTyping />
        </section>
      )}
    </div>
  );
}

function CounterBill() {
  const { products, settings } = useShop();
  const toast = useUI((s) => s.toast);
  const showLimit = useUI((s) => s.showLimit);
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [student, setStudent] = useState(null);
  const [cart, setCart] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [filter, setFilter] = useState('');

  // debounced search by admission number or name
  useEffect(() => {
    if (!q.trim()) return setResults([]);
    const t = setTimeout(() => api.get(`/students/search?q=${encodeURIComponent(q.trim())}`).then(setResults).catch(() => {}), 220);
    return () => clearTimeout(t);
  }, [q]);

  const active = useMemo(() => products.filter((p) => p.isActive !== false && p.name.toLowerCase().includes(filter.toLowerCase())), [products, filter]);
  const lines = Object.entries(cart).map(([id, qty]) => ({ p: products.find((x) => x._id === id), qty })).filter((l) => l.p);
  const total = Math.round(lines.reduce((s, l) => s + l.p.price * l.qty, 0) * 100) / 100;
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const blocked = student && overLimit(student, total, settings);

  const change = (p, d) => {
    const next = (cart[p._id] || 0) + d;
    if (next > p.stock) return toast(`Only ${p.stock} of ${p.name} available.`, 'warn');
    const c = { ...cart };
    if (next <= 0) delete c[p._id];
    else c[p._id] = next;
    setCart(c);
  };

  const info = () => ({
    mode: settings.paymentMode,
    limit: settings.moneyLimit,
    dues: student.dues,
    walletBalance: student.walletBalance,
    total,
    projected: settings.paymentMode === 'wallet' ? student.walletBalance - total : student.dues + total
  });

  const submit = async () => {
    if (blocked) return showLimit(info());
    setBusy(true);
    try {
      const r = await api.post('/billing', { studentId: student._id, items: lines.map((l) => ({ productId: l.p._id, qty: l.qty })) });
      setStudent(r.student);
      setDone(r.order);
      setCart({});
    } catch (e) {
      if (e.code === 'LIMIT_EXCEEDED') showLimit(e.details);
      else toast(e.message, 'error');
      // refresh student so the limit hints are accurate
      api.get(`/students/${student._id}`).then(setStudent).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="bill-h">
      <h2 id="bill-h" className="font-display text-3xl font-black">Counter billing</h2>
      <p className="mb-5 text-sm text-ink/60">Find the student, tap items, submit. Same limit and stock rules as online orders.</p>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <div className="card relative p-4">
            <label className="label" htmlFor="stu-q">Student (admission number or name)</label>
            <input id="stu-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ADM1001 or Aarav…" autoComplete="off" />
            {results.length > 0 && (
              <ul className="absolute inset-x-4 top-[88px] z-20 max-h-72 overflow-y-auto rounded-xl border border-ink/10 bg-white shadow-lift">
                {results.map((s) => (
                  <li key={s._id}>
                    <button className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-cream disabled:opacity-40" disabled={!s.isActive} onClick={() => { setStudent(s); setQ(''); setResults([]); setDone(null); setCart({}); }}>
                      <span><b>{s.name}</b> <span className="text-xs text-ink/55">{s.admissionNo} · {s.section}{!s.isActive && ' · deactivated'}</span></span>
                      <span className="font-mono text-xs">dues <Money value={s.dues} /></span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {student && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-cream p-4">
                <div>
                  <div className="font-display text-xl font-black">{student.name}</div>
                  <div className="text-sm text-ink/60">{student.admissionNo} · Section {student.section}</div>
                </div>
                <div className="flex gap-5 font-mono text-sm">
                  <div><div className="text-[10px] uppercase tracking-widest text-ink/50">Dues</div><b className={blocked ? 'text-brick' : ''}><Money value={student.dues} /></b></div>
                  <div><div className="text-[10px] uppercase tracking-widest text-ink/50">Wallet</div><b className="text-pine"><Money value={student.walletBalance} /></b></div>
                  <div><div className="text-[10px] uppercase tracking-widest text-ink/50">Limit</div><b><Money value={settings.moneyLimit} /></b></div>
                </div>
              </div>
            )}
          </div>

          {student ? (
            <div>
              <input className="input mb-3" placeholder="Filter products…" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter products" />
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {active.map((p) => {
                  const qty = cart[p._id] || 0;
                  const out = p.stock <= 0;
                  return (
                    <li key={p._id} className={`flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-card ${out ? 'opacity-50 grayscale' : ''}`}>
                      <img src={imgSrc(p.image)} alt="" className="h-14 w-14 rounded-xl object-cover" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold">{p.name}</div>
                        <div className="flex items-center gap-2"><Money value={p.price} className="font-mono text-sm text-pine" /><StockBadge product={p} /></div>
                      </div>
                      <div className="flex items-center gap-1 rounded-full bg-coral px-1 text-paper">
                        <button className="h-8 w-8 rounded-full hover:bg-white/15 disabled:opacity-30" disabled={!qty} onClick={() => change(p, -1)} aria-label={`Remove one ${p.name}`}>−</button>
                        <span className="w-5 text-center font-mono text-sm">{qty}</span>
                        <button className="h-8 w-8 rounded-full hover:bg-white/15 disabled:opacity-30" disabled={out || qty >= p.stock} onClick={() => change(p, 1)} aria-label={`Add one ${p.name}`}>+</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="rounded-2xl border-2 border-dashed border-ink/15 p-12 text-center text-ink/55">Search for a student to start a bill.</p>
          )}
        </div>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="card p-5">
            {done ? (
              <div className="text-center">
                <Stamp text="ACCEPTED" size="text-3xl" />
                <p className="mt-4 font-mono text-sm">{done.billNo}</p>
                <div className="mt-1 text-3xl font-black"><CountUp value={done.total} /></div>
                <p className="mt-2 text-sm text-ink/60">Saved to {student?.name}'s history and the admin records.</p>
                <button className="btn btn-ink mt-5 w-full" onClick={() => setDone(null)}>New bill</button>
              </div>
            ) : (
              <>
                <h3 className="font-display text-2xl font-black">Live bill</h3>
                <ul className="mt-3 space-y-1.5 font-mono text-sm">
                  {lines.length === 0 && <li className="text-ink/45">No items yet.</li>}
                  {lines.map((l) => (
                    <li key={l.p._id} className="flex justify-between gap-2"><span className="truncate">{l.qty} × {l.p.name}</span><Money value={l.qty * l.p.price} /></li>
                  ))}
                </ul>
                <div className="my-4 border-t-2 border-dashed border-ink/20" />
                <div className="flex items-baseline justify-between text-3xl font-black"><span className="font-display">Total</span><CountUp value={total} /></div>
                {blocked && count > 0 && <div role="alert" className="mt-3 rounded-xl bg-brick/10 px-3 py-2 text-sm font-bold text-brick">⛔ {LIMIT_MESSAGE}</div>}
                <button className={`btn mt-4 w-full py-3.5 ${blocked ? 'btn-danger' : 'btn-coral'}`} disabled={!student || count === 0 || busy} onClick={submit}>
                  {busy ? 'Saving…' : blocked ? 'Blocked · see why' : `Submit bill · ${count} item${count === 1 ? '' : 's'}`}
                </button>
              </>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
