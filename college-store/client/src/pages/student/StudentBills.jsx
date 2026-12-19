import { useStudent } from '../../store/student.js';
import { BillCard } from '../../components/Bill.jsx';
import { Money, Skeleton } from '../../components/ui.jsx';
import { Title, withRunning } from './shared.jsx';

export default function StudentBills() {
  const data = useStudent((s) => s.data);
  const history = data ? withRunning(data.orders) : null;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <Title kicker="History">Your bills</Title>
        {data && <div className="mb-6 text-right text-sm text-ink/60">Running total <b className="font-mono text-ink"><Money value={data.totals.spent} /></b></div>}
      </div>
      {!history ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-60" />)}</div>
      ) : history.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-ink/15 p-10 text-center text-ink/55">No bills yet. Your first order will show up here.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {history.map(({ o, run }, i) => <BillCard key={o._id} order={o} running={run} animate index={i} />)}
        </div>
      )}
    </>
  );
}
