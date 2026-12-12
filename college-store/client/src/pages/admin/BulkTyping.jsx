import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api.js';
import { useShop } from '../../store/shop.js';
import { useUI } from '../../store/ui.js';
import { Money, Skeleton } from '../../components/ui.jsx';
import { parseBulk } from '../../lib/bulkParse.js';

/** Bulk billing by typing: one line per student, parsed live into a preview you can check before submitting. */
export default function BulkTyping() {
  const { products, settings } = useShop();
  const toast = useUI((s) => s.toast);
  const [students, setStudents] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState({}); // line number -> {ok, message}

  const loadStudents = () => api.get('/students').then(setStudents).catch((e) => toast(e.message, 'error'));
  useEffect(() => { loadStudents(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => (students ? parseBulk(text, students, products, settings) : []), [text, students, products, settings]);
  const valid = rows.filter((r) => !r.error && !outcome[r.line]?.ok);
  const total = Math.round(valid.reduce((s, r) => s + r.total, 0) * 100) / 100;
  const symbol = settings.currencySymbol;

  const example = () => {
    const s = (students || []).filter((x) => x.isActive).slice(0, 3);
    const p = products.filter((x) => x.isActive !== false && x.stock > 3);
    if (s.length < 3 || p.length < 2) return toast('Need at least 3 active students and 2 stocked products for an example.', 'warn');
    setText(`# one bill per line\n${s[0].admissionNo} ${p[0].name} 2, ${p[1].name} 1\n${s[1].admissionNo} ${p[1].name} x3\n${s[2].admissionNo} 25`);
    setOutcome({});
  };

  const submit = async () => {
    if (!valid.length) return;
    setBusy(true);
    try {
      const r = await api.post('/billing/bulk', {
        bills: valid.map((row) =>
          row.amount !== null
            ? { studentId: row.student._id, amount: row.amount, note: 'Bulk typed' }
            : { studentId: row.student._id, items: row.items.map((i) => ({ productId: i.product._id, qty: i.qty })) }
        )
      });
      const next = { ...outcome };
      r.results.forEach((res) => {
        const row = valid[res.index];
        next[row.line] = res.ok ? { ok: true, message: res.order.billNo } : { ok: false, message: res.error.message };
      });
      setOutcome(next);
      toast(r.summary.failed ? `${r.summary.ok} saved, ${r.summary.failed} blocked by the server. See the red rows.` : `${r.summary.ok} bills saved · ${symbol}${r.summary.total}`, r.summary.failed ? 'warn' : 'success');
      await Promise.all([loadStudents(), useShop.getState().refreshProducts(true)]);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const clearDone = () => {
    const keep = text.split(/\r?\n/).filter((_, i) => !outcome[i + 1]?.ok);
    setText(keep.join('\n'));
    setOutcome({});
  };
  const anyDone = Object.values(outcome).some((o) => o.ok);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card p-4">
        <div className="mb-2 flex items-center justify-between">
          <label className="label !mb-0" htmlFor="bulk-text">Bills (one per line)</label>
          <button className="text-xs font-bold text-coral hover:underline" onClick={example}>Load example</button>
        </div>
        <textarea
          id="bulk-text"
          className="input min-h-[300px] font-mono text-[13px] leading-relaxed"
          value={text}
          onChange={(e) => { setText(e.target.value); setOutcome({}); }}
          placeholder={'ADM1001 Imili 2, Pudding 1\nADM1002 Boost x3\nADM1003 25'}
          spellCheck={false}
          autoCapitalize="off"
        />
        <ul className="mt-3 space-y-1 text-xs text-ink/60">
          <li><code className="rounded bg-cream px-1.5 py-0.5">ADM1001 Imili 2, Pudding 1</code> items, deducts stock</li>
          <li><code className="rounded bg-cream px-1.5 py-0.5">ADM1002 Boost x3</code> also <code>3 Boost</code>; names can be shortened if unique</li>
          <li><code className="rounded bg-cream px-1.5 py-0.5">ADM1003 25</code> a plain amount, no stock change</li>
          <li>Lines starting with <code>#</code> are ignored.</li>
        </ul>
      </div>

      <div className="card p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="font-display text-2xl font-black">Preview <span className="font-mono text-sm font-normal text-ink/50">({rows.length} line{rows.length === 1 ? '' : 's'})</span></h3>
          <div className="text-right font-mono text-xs text-ink/55">{valid.length} ready · <b className="text-ink"><Money value={total} /></b></div>
        </div>
        {!students ? <Skeleton className="h-40" /> : rows.length === 0 ? (
          <p className="rounded-xl border-2 border-dashed border-ink/15 p-10 text-center text-sm text-ink/55">Type or paste bills on the left. Each line is checked as you type.</p>
        ) : (
          <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
            {rows.map((r) => {
              const o = outcome[r.line];
              const tone = o?.ok ? 'bg-pine/10' : o && !o.ok ? 'bg-brick/10' : r.error ? 'bg-brick/10' : 'bg-cream';
              const msg = o ? (o.ok ? `✓ Saved ${o.message}` : `⛔ ${o.message}`) : r.error ? `⛔ ${r.error}` : '';
              return (
                <li key={r.line} className={`rounded-xl p-3 text-sm ${tone}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-bold"><span className="mr-1.5 font-mono text-xs font-normal text-ink/40">#{r.line}</span>{r.student ? `${r.student.name} · ${r.student.admissionNo}` : r.raw}</div>
                      {!r.error && (
                        <div className="truncate text-xs text-ink/60">{r.amount !== null ? 'Amount only' : r.items.map((i) => `${i.qty}× ${i.product.name}`).join(', ')}</div>
                      )}
                    </div>
                    {!r.error && <Money value={r.total} className="shrink-0 font-mono font-medium" />}
                  </div>
                  {msg && <div role={o?.ok ? 'status' : 'alert'} className={`mt-1 text-xs font-bold ${o?.ok ? 'text-pine' : 'text-brick'}`}>{msg}</div>}
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
          <button className="btn btn-pine py-3.5 text-base" disabled={!valid.length || busy} onClick={submit}>
            {busy ? 'Saving…' : valid.length ? `Submit ${valid.length} bill${valid.length === 1 ? '' : 's'} · ${symbol}${total}` : 'Nothing to submit'}
          </button>
          {anyDone && <button className="btn btn-ghost" onClick={clearDone}>Clear saved lines</button>}
        </div>
        <p className="mt-2 text-xs text-ink/55">Lines marked ready are only a preview. The server re-checks stock and the limit on each bill, and any it blocks stay in red.</p>
      </div>
    </div>
  );
}
