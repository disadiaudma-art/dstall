import { Link } from 'react-router-dom';
import { useAuth } from '../../store/auth.js';
import { useShop } from '../../store/shop.js';
import { useStudent } from '../../store/student.js';
import { BillCard } from '../../components/Bill.jsx';
import { Skeleton } from '../../components/ui.jsx';
import { Title, WalletCards, withRunning } from './shared.jsx';

export default function StudentHome() {
  const user = useAuth((s) => s.user);
  const settings = useShop((s) => s.settings);
  const data = useStudent((s) => s.data);
  const recent = data ? withRunning(data.orders).slice(0, 3) : null;

  return (
    <>
      <Title kicker="Student portal" sub={`${user.admissionNo} · Section ${user.section}`}>Hi, {user.name.split(' ')[0]}.</Title>
      {!settings.storeOpen && <div role="status" className="mb-4 rounded-2xl bg-brick/10 p-4 font-bold text-brick">The store is closed right now, so new orders are paused.</div>}
      <WalletCards totals={data?.totals} />

      <Link to="/student/order" className="btn btn-coral mt-6 w-full sm:w-auto">Order now</Link>

      <section className="mt-10" aria-labelledby="recent-h">
        <div className="mb-4 flex items-end justify-between">
          <h2 id="recent-h" className="font-display text-2xl font-black">Recent bills</h2>
          <Link to="/student/bills" className="text-sm font-bold text-coral hover:underline">View all</Link>
        </div>
        {!recent ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-60" />)}</div>
        ) : recent.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-ink/15 p-10 text-center text-ink/55">No bills yet. Your first order will show up here.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map(({ o, run }, i) => <BillCard key={o._id} order={o} running={run} animate index={i} />)}
          </div>
        )}
      </section>
    </>
  );
}
