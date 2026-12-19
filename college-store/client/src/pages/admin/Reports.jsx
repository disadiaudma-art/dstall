import { useCallback, useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useShop } from '../../store/shop.js';
import { useUI } from '../../store/ui.js';
import { BillCard } from '../../components/Bill.jsx';
import { Money, Skeleton } from '../../components/ui.jsx';

export default function Reports() {
  const sections = useShop((s) => s.settings.sections);
  const toast = useUI((s) => s.toast);
  const [f, setF] = useState({ section: '', student: '', from: '', to: '', status: 'accepted' });
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('students');
  const [exporting, setExporting] = useState('');

  const qs = useCallback(
    (extra = {}) => {
      const p = new URLSearchParams();
      Object.entries({ ...f, ...extra }).forEach(([k, v]) => v && p.set(k, v));
      return p.toString();
    },
    [f]
  );

  const run = useCallback(() => {
    setData(null);
    api.get(`/reports/summary?${qs()}`).then(setData).catch((e) => toast(e.message, 'error'));
  }, [qs, toast]);

  useEffect(() => {
    const t = setTimeout(run, 300);
    return () => clearTimeout(t);
  }, [run]);

  const exportAs = async (format) => {
    setExporting(format);
    try {
      await api.download(`/reports/export?${qs({ format })}`, `report.${format}`);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setExporting('');
    }
  };

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <section aria-labelledby="rp-h">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="rp-h" className="font-display text-3xl font-black">Reports</h2>
          <p className="text-sm text-ink/60">Every student's totals and bills. Filters apply to the export too.</p>
        </div>
        <div className="flex gap-2">
          {[['xlsx', 'Excel'], ['csv', 'CSV'], ['pdf', 'PDF']].map(([k, l]) => (
            <button key={k} className="btn btn-ink !px-4 !py-2" disabled={!!exporting} onClick={() => exportAs(k)}>{exporting === k ? '…' : `⬇ ${l}`}</button>
          ))}
        </div>
      </div>

      <div className="card mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div><label className="label" htmlFor="r-sec">Section</label>
          <select id="r-sec" className="input" value={f.section} onChange={set('section')}><option value="">All sections</option>{sections.map((s) => <option key={s}>{s}</option>)}</select></div>
        <div><label className="label" htmlFor="r-stu">Student (adm. no)</label><input id="r-stu" className="input" placeholder="ADM1001" value={f.student} onChange={set('student')} /></div>
        <div><label className="label" htmlFor="r-from">From</label><input id="r-from" className="input" type="date" value={f.from} onChange={set('from')} /></div>
        <div><label className="label" htmlFor="r-to">To</label><input id="r-to" className="input" type="date" value={f.to} onChange={set('to')} /></div>
        <div><label className="label" htmlFor="r-st">Status</label>
          <select id="r-st" className="input" value={f.status} onChange={set('status')}><option value="accepted">Accepted</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select></div>
      </div>

      {!data ? <Skeleton className="h-64" /> : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="card p-4"><div className="font-mono text-xs uppercase tracking-widest text-ink/55">Grand total</div><Money value={data.grandTotal} className="font-display text-3xl font-black text-pine" /></div>
            <div className="card p-4"><div className="font-mono text-xs uppercase tracking-widest text-ink/55">Bills</div><div className="font-display text-3xl font-black">{data.billCount}</div></div>
            <div className="card p-4"><div className="font-mono text-xs uppercase tracking-widest text-ink/55">Students</div><div className="font-display text-3xl font-black">{data.students.length}</div></div>
          </div>
          <div className="mb-3 flex gap-1 rounded-full bg-cream p-1 sm:w-fit">
            {[['students', 'Student totals'], ['bills', 'All bills']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 text-sm font-bold ${tab === k ? 'bg-coral text-white' : ''}`}>{l}</button>)}
          </div>
          {tab === 'students' ? (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-cream text-left text-[11px] uppercase tracking-wider text-ink/55"><tr><th className="px-4 py-2">Adm. no</th><th>Name</th><th>Section</th><th className="text-right">Bills</th><th className="text-right">Items</th><th className="text-right">Total</th><th className="px-4 text-right">Dues</th></tr></thead>
                <tbody className="divide-y divide-ink/8">
                  {data.students.map((r) => (
                    <tr key={r.admissionNo}><td className="px-4 py-2 font-mono">{r.admissionNo}</td><td className="font-bold">{r.name}</td><td>{r.section}</td><td className="text-right">{r.bills}</td><td className="text-right">{r.items}</td><td className="text-right font-mono"><Money value={r.total} /></td><td className="px-4 text-right font-mono text-brick"><Money value={r.dues} /></td></tr>
                  ))}
                  {data.students.length === 0 && <tr><td colSpan={7} className="p-10 text-center text-ink/55">No bills match these filters.</td></tr>}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {data.orders.slice(0, 60).map((o) => (
                <BillCard key={o._id} order={o} header={<div className="mb-2 text-xs font-bold">{o.student?.name} <span className="font-normal text-ink/55">· {o.student?.admissionNo} · {o.section}</span></div>} />
              ))}
              {data.orders.length === 0 && <p className="col-span-full p-10 text-center text-ink/55">No bills match these filters.</p>}
              {data.orders.length > 60 && <p className="col-span-full text-center text-sm text-ink/55">Showing 60 of {data.orders.length}. Export for the full list.</p>}
            </div>
          )}
        </>
      )}
    </section>
  );
}
