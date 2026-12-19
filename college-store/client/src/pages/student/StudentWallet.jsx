import { useStudent } from '../../store/student.js';
import { Money, Skeleton } from '../../components/ui.jsx';
import { Title, WalletCards } from './shared.jsx';

const LABEL = { topup: 'Cash received', purchase: 'Purchase', adjust: 'Adjustment' };

export default function StudentWallet() {
  const data = useStudent((s) => s.data);
  const txns = useStudent((s) => s.txns);
  return (
    <>
      <Title kicker="Money" sub="Your balance, dues and every entry on your account.">Wallet</Title>
      <WalletCards totals={data?.totals} />
      <section className="mt-10" aria-labelledby="tx-h">
        <h2 id="tx-h" className="mb-4 font-display text-2xl font-black">Transactions</h2>
        {!txns ? (
          <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : txns.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-ink/15 p-10 text-center text-ink/55">Nothing here yet.</p>
        ) : (
          <ul className="space-y-2">
            {txns.map((t) => (
              <li key={t._id} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3.5 shadow-card">
                <div className="min-w-0">
                  <div className="font-bold">{LABEL[t.type] || t.type} <span className="font-mono text-[10px] uppercase tracking-widest text-ink/45">{t.target}</span></div>
                  <div className="truncate text-xs text-ink/55">{new Date(t.createdAt).toLocaleString()}{t.note ? ` · ${t.note}` : ''}</div>
                </div>
                <Money value={t.amount} className="font-mono font-bold" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
