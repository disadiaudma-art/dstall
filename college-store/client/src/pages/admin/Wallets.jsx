import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useUI } from '../../store/ui.js';
import { useShop } from '../../store/shop.js';
import { CountUp, Money, Skeleton } from '../../components/ui.jsx';
import { fmtDate } from '../../lib/format.js';

export default function Wallets() {
  const toast = useUI((s) => s.toast);
  const settings = useShop((s) => s.settings);
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [student, setStudent] = useState(null);
  const [tx, setTx] = useState(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [walletBalance, setWalletBalance] = useState('');
  const [dues, setDues] = useState('');
  const [savingBalances, setSavingBalances] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      const path = q.trim() ? `/students/search?q=${encodeURIComponent(q.trim())}` : '/students?active=1';
      api.get(path).then((r) => setResults(r.slice(0, 30))).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const select = (s) => {
    setStudent(s);
    setWalletBalance(String(s.walletBalance));
    setDues(String(s.dues));
    setTx(null);
    api.get(`/students/${s._id}/transactions`).then(setTx).catch(() => setTx([]));
  };

  const saveBalances = async (e) => {
    e.preventDefault();
    setSavingBalances(true);
    try {
      const result = await api.patch(`/students/${student._id}/balances`, {
        walletBalance: Number(walletBalance),
        dues: Number(dues)
      });
      setStudent(result.student);
      setWalletBalance(String(result.student.walletBalance));
      setDues(String(result.student.dues));
      setResults((rs) => rs.map((s) => (s._id === result.student._id ? result.student : s)));
      setTx((current) => [...result.transactions, ...(current || [])]);
      toast('Student balances updated', 'success');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSavingBalances(false);
    }
  };

  const act = async (action) => {
    const amt = Number(amount);
    if (!(amt > 0)) return toast('Enter an amount greater than zero.', 'warn');
    setBusy(true);
    try {
      const r = await api.post(`/students/${student._id}/wallet`, { action, amount: amt, note: note || undefined });
      setStudent(r.student);
      setWalletBalance(String(r.student.walletBalance));
      setDues(String(r.student.dues));
      setResults((rs) => rs.map((s) => (s._id === r.student._id ? r.student : s)));
      setTx((t) => [r.transaction, ...(t || [])]);
      setAmount('');
      setNote('');
      toast(action === 'topup' ? 'Wallet topped up' : action === 'deduct' ? 'Amount deducted' : 'Dues settled', 'success');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="wl-h">
      <h2 id="wl-h" className="font-display text-3xl font-black">Student wallets</h2>
      <p className="mb-5 text-sm text-ink/60">Top up or deduct a wallet, settle dues paid in cash, and review every transaction.</p>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="card p-4">
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search admission no. or name…" aria-label="Search students" />
          <ul className="mt-3 max-h-[60vh] space-y-1 overflow-y-auto">
            {results.map((s) => (
              <li key={s._id}>
                <button onClick={() => select(s)} className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition ${student?._id === s._id ? 'bg-ink text-paper' : 'hover:bg-cream'}`}>
                  <span><b>{s.name}</b><br /><span className="text-xs opacity-60">{s.admissionNo} · {s.section}</span></span>
                  <span className="font-mono text-xs"><Money value={s.walletBalance} /></span>
                </button>
              </li>
            ))}
            {results.length === 0 && <li className="p-6 text-center text-sm text-ink/50">No students found.</li>}
          </ul>
        </div>

        <div>
          {!student ? (
            <p className="rounded-2xl border-2 border-dashed border-ink/15 p-14 text-center text-ink/55">Pick a student to manage their wallet.</p>
          ) : (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="card bg-pine p-4 text-white"><div className="font-mono text-xs uppercase tracking-widest text-white/70">Wallet</div><CountUp value={student.walletBalance} className="font-display text-3xl font-black" /></div>
                <div className="card p-4"><div className="font-mono text-xs uppercase tracking-widest text-ink/55">Dues</div><CountUp value={student.dues} className="font-display text-3xl font-black text-brick" /></div>
                <div className="card p-4"><div className="font-mono text-xs uppercase tracking-widest text-ink/55">Student</div><div className="truncate font-bold">{student.name}</div><div className="text-xs text-ink/55">{student.admissionNo} · {student.section}</div></div>
              </div>

              <form className="card p-4" onSubmit={saveBalances}>
                <h3 className="font-display text-xl font-black">Set balances</h3>
                <p className="mt-1 text-xs text-ink/55">Enter the new total wallet balance and outstanding dues. Changes are recorded in the transaction log.</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div><label className="label" htmlFor="w-balance">Wallet balance ({settings.currencySymbol})</label><input id="w-balance" className="input" type="number" min="0" max="100000" step="0.01" value={walletBalance} onChange={(e) => setWalletBalance(e.target.value)} required /></div>
                  <div><label className="label" htmlFor="w-dues">Outstanding dues ({settings.currencySymbol})</label><input id="w-dues" className="input" type="number" min="0" max="100000" step="0.01" value={dues} onChange={(e) => setDues(e.target.value)} required /></div>
                </div>
                <button className="btn btn-coral mt-3" disabled={savingBalances}>{savingBalances ? 'Saving…' : 'Save balances'}</button>
              </form>

              <div className="card p-4">
                <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
                  <div><label className="label" htmlFor="w-amt">Amount ({settings.currencySymbol})</label><input id="w-amt" className="input" type="number" min="0" step="0.5" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
                  <div><label className="label" htmlFor="w-note">Note (optional)</label><input id="w-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} /></div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="btn btn-pine" disabled={busy} onClick={() => act('topup')}>+ Top up wallet</button>
                  <button className="btn btn-ghost" disabled={busy} onClick={() => act('deduct')}>− Deduct from wallet</button>
                  <button className="btn btn-ink" disabled={busy || student.dues <= 0} onClick={() => act('settle')}>Settle dues (cash received)</button>
                </div>
              </div>

              <div className="card overflow-hidden">
                <div className="border-b border-ink/10 px-4 py-3 font-display text-xl font-black">Transaction log</div>
                {!tx ? <div className="p-4"><Skeleton className="h-24" /></div> : tx.length === 0 ? <p className="p-8 text-center text-sm text-ink/55">No transactions yet.</p> : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[480px] text-sm">
                      <thead className="bg-cream text-left text-[11px] uppercase tracking-wider text-ink/55"><tr><th className="px-4 py-2">When</th><th>Type</th><th>Applies to</th><th className="text-right">Amount</th><th className="px-4 text-right">Balance</th></tr></thead>
                      <tbody className="divide-y divide-ink/8">
                        {tx.map((t) => (
                          <tr key={t._id}>
                            <td className="px-4 py-2 text-ink/60">{fmtDate(t.createdAt)}</td>
                            <td className="capitalize">{t.type}{t.note && <div className="max-w-[200px] truncate text-xs text-ink/45">{t.note}</div>}</td>
                            <td className="capitalize">{t.target}</td>
                            <td className={`text-right font-mono ${t.amount < 0 ? 'text-brick' : 'text-pine'}`}>{t.amount > 0 ? '+' : ''}<Money value={t.amount} /></td>
                            <td className="px-4 text-right font-mono"><Money value={t.balanceAfter ?? 0} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
