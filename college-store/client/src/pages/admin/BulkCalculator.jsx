import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { api } from '../../lib/api.js';
import { useShop } from '../../store/shop.js';
import { useUI } from '../../store/ui.js';
import { CountUp, Money } from '../../components/ui.jsx';
import { evaluate, pressKey, KEY_FROM_EVENT } from '../../lib/calc.js';
import { overLimit } from '../../lib/format.js';
import StudentSearch from './StudentSearch.jsx';

const KEYS = [
  ['C', '(', ')', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '.', '⌫', '=']
];
const isOp = (k) => '÷×−+'.includes(k);

/** Bulk billing, calculator style: key in an amount, add it to the batch, then submit the whole batch. */
export default function BulkCalculator() {
  const settings = useShop((s) => s.settings);
  const toast = useUI((s) => s.toast);
  const showLimit = useUI((s) => s.showLimit);
  const [student, setStudent] = useState(null);
  const [expr, setExpr] = useState('');
  const [note, setNote] = useState('');
  const [batch, setBatch] = useState([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState([]); // successfully submitted this session
  const idRef = useRef(0);
  const padRef = useRef(null);

  const result = useMemo(() => evaluate(expr), [expr]);
  const batchTotal = Math.round(batch.reduce((s, b) => s + b.amount, 0) * 100) / 100;
  const symbol = settings.currencySymbol;

  const press = (k) => {
    if (k === '=') return result !== null && setExpr(String(result));
    setExpr((e) => pressKey(e, k));
  };

  const onKeyDown = (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'Enter') { e.preventDefault(); return addToBatch(); }
    const k = KEY_FROM_EVENT[e.key] || e.key;
    if (/^[0-9.()+]$/.test(k) || '×÷−⌫C'.includes(k)) { e.preventDefault(); press(k); }
  };

  // what this student would already owe once the earlier batch items for them go through
  const pendingFor = (id) => batch.filter((b) => b.student._id === id).reduce((s, b) => s + b.amount, 0);
  const effective = (s) => ({ ...s, dues: s.dues + pendingFor(s._id), walletBalance: s.walletBalance - pendingFor(s._id) });

  const addToBatch = () => {
    if (!student) return toast('Pick a student first.', 'warn');
    if (result === null || result <= 0) return toast('Enter an amount greater than zero.', 'warn');
    if (result > 10000) return toast('Amount is too large for one bill.', 'warn');
    const eff = effective(student);
    if (overLimit(eff, result, settings)) {
      return showLimit({
        mode: settings.paymentMode, limit: settings.moneyLimit, dues: eff.dues, walletBalance: eff.walletBalance, total: result,
        projected: settings.paymentMode === 'wallet' ? eff.walletBalance - result : eff.dues + result
      });
    }
    setBatch((b) => [...b, { id: ++idRef.current, student, amount: result, note: note.trim() || expr, expr }]);
    setExpr('');
    setNote('');
    padRef.current?.focus();
  };

  const submitAll = async () => {
    if (!batch.length) return;
    setBusy(true);
    try {
      const r = await api.post('/billing/bulk', {
        bills: batch.map((b) => ({ studentId: b.student._id, amount: b.amount, note: b.note.slice(0, 120) }))
      });
      const ok = [];
      const failed = [];
      r.results.forEach((res) => {
        const item = batch[res.index];
        if (res.ok) ok.push({ ...item, order: res.order });
        else failed.push({ ...item, error: res.error.message });
      });
      setBatch(failed);
      setDone((d) => [...ok, ...d]);
      if (student) {
        const mine = r.results.filter((x) => x.ok && x.student?._id === student._id).pop();
        if (mine) setStudent(mine.student);
      }
      toast(
        failed.length ? `${ok.length} saved, ${failed.length} blocked. See the red rows.` : `${ok.length} bill${ok.length === 1 ? '' : 's'} saved · ${symbol}${r.summary.total}`,
        failed.length ? 'warn' : 'success'
      );
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = (id) => setBatch((b) => b.filter((x) => x.id !== id));
  const wide = expr.length > 16;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
      <div className="space-y-4">
        <div className="card p-4">
          <StudentSearch onSelect={setStudent} />
          {student && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cream p-3 text-sm">
              <div><b>{student.name}</b><div className="text-xs text-ink/60">{student.admissionNo} · {student.section}</div></div>
              <div className="font-mono text-xs">dues <b><Money value={student.dues + pendingFor(student._id)} /></b> / <Money value={settings.moneyLimit} /></div>
            </div>
          )}
        </div>

        <div ref={padRef} tabIndex={0} onKeyDown={onKeyDown} className="card overflow-hidden p-0 outline-none focus-visible:ring-2 focus-visible:ring-coral" aria-label="Calculator. Type digits and operators; Enter adds to the batch.">
          <div className="bg-ink px-5 pb-4 pt-5 text-right text-paper">
            <div className={`min-h-[1.5rem] break-all font-mono text-paper/60 ${wide ? 'text-sm' : 'text-lg'}`} aria-live="polite">{expr || '0'}</div>
            <div className="mt-1 font-display text-5xl font-black" aria-label="Result">
              {result === null ? <span className="text-paper/30">—</span> : <CountUp value={result} duration={0.25} />}
            </div>
          </div>
          <div className="grid grid-cols-4 gap-px bg-ink/10">
            {KEYS.flat().map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => press(k)}
                aria-label={{ '⌫': 'Backspace', C: 'Clear', '÷': 'Divide', '×': 'Multiply', '−': 'Minus', '+': 'Plus', '=': 'Equals' }[k] || k}
                className={`h-14 text-xl font-bold transition active:scale-95 ${k === '=' ? 'bg-coral text-white hover:bg-brick' : isOp(k) ? 'bg-cream text-coral hover:bg-mist' : k === 'C' ? 'bg-white text-brick hover:bg-cream' : 'bg-white hover:bg-cream'}`}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="space-y-3 p-4">
            <div>
              <label className="label" htmlFor="calc-note">Label (optional)</label>
              <input id="calc-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder="e.g. Snacks, Tuesday" />
            </div>
            <button className="btn btn-coral w-full py-3.5 text-base" onClick={addToBatch} disabled={!student || result === null || result <= 0}>
              Add {result !== null && result > 0 ? `${symbol}${result}` : ''} to batch
            </button>
            <p className="text-xs text-ink/55">Calculator bills are amount-only: they count toward dues and the limit but don’t change stock. Use <b>Counter bill</b> to deduct items.</p>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="card p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="font-display text-2xl font-black">Batch <span className="font-mono text-sm font-normal text-ink/50">({batch.length})</span></h3>
            <div className="text-right"><div className="font-mono text-[10px] uppercase tracking-widest text-ink/50">Batch total</div><CountUp value={batchTotal} className="font-display text-3xl font-black" /></div>
          </div>
          {batch.length === 0 ? (
            <p className="rounded-xl border-2 border-dashed border-ink/15 p-8 text-center text-sm text-ink/55">Pick a student, key in an amount and press <b>Add to batch</b>. Repeat for each student, then submit them all at once.</p>
          ) : (
            <ul className="space-y-2">
              <AnimatePresence initial={false}>
                {batch.map((b) => (
                  <motion.li key={b.id} layout initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className={`flex items-center gap-3 rounded-xl p-3 ${b.error ? 'bg-brick/10' : 'bg-cream'}`}>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{b.student.name} <span className="font-normal text-ink/55">· {b.student.admissionNo}</span></div>
                      <div className="truncate font-mono text-xs text-ink/55">{b.note}</div>
                      {b.error && <div role="alert" className="mt-1 text-xs font-bold text-brick">⛔ {b.error}</div>}
                    </div>
                    <Money value={b.amount} className="font-mono text-base font-medium" />
                    <button className="grid h-8 w-8 place-items-center rounded-full text-ink/50 hover:bg-ink/10" onClick={() => remove(b.id)} aria-label="Remove from batch">✕</button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
          <button className="btn btn-pine mt-4 w-full py-3.5 text-base" onClick={submitAll} disabled={!batch.length || busy}>
            {busy ? 'Saving…' : batch.length ? `Submit ${batch.length} bill${batch.length === 1 ? '' : 's'} · ${symbol}${batchTotal}` : 'Submit batch'}
          </button>
        </div>

        {done.length > 0 && (
          <div className="card p-4">
            <h3 className="mb-2 font-display text-xl font-black">Saved this session <span className="font-mono text-sm font-normal text-ink/50">({done.length})</span></h3>
            <ul className="max-h-60 divide-y divide-ink/8 overflow-y-auto text-sm">
              {done.map((d) => (
                <li key={d.order._id} className="flex items-center justify-between gap-3 py-2">
                  <span className="truncate"><b>{d.student.name}</b> <span className="text-ink/50">{d.order.billNo}</span></span>
                  <span className="font-mono text-pine">✓ <Money value={d.amount} /></span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
