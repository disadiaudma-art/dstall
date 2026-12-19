import { useMemo, useState } from 'react';
import { useShop } from '../../store/shop.js';
import { BillPanel } from '../../components/BillPanel.jsx';
import { Skeleton } from '../../components/ui.jsx';
import { OrderRow, Title } from './shared.jsx';

export default function StudentOrder() {
  const { products, loading, settings } = useShop();
  const [q, setQ] = useState('');
  const list = useMemo(
    () => products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => Number(a.stock <= 0) - Number(b.stock <= 0)),
    [products, q]
  );
  return (
    <>
      <Title kicker="Order directly">What would you like?</Title>
      {!settings.storeOpen && <div role="status" className="mb-4 rounded-2xl bg-brick/10 p-4 font-bold text-brick">The store is closed right now, so new orders are paused.</div>}
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <section aria-label="Products">
          <input className="input mb-4 !w-full sm:!w-72" placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
          <ul className="space-y-2.5">
            {loading ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[84px]" />) : list.map((p) => <OrderRow key={p._id} p={p} />)}
          </ul>
        </section>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card hidden p-5 lg:block"><BillPanel /></div>
        </aside>
      </div>
    </>
  );
}
