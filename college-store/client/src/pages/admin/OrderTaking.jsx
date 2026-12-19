import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../../lib/api.js';
import { useAdmin } from '../../store/admin.js';
import { useShop } from '../../store/shop.js';
import { useUI } from '../../store/ui.js';
import { BillCard } from '../../components/Bill.jsx';
import { Modal } from '../../components/overlays.jsx';
import { Money, Skeleton } from '../../components/ui.jsx';
import { LIMIT_MESSAGE, overLimit } from '../../lib/format.js';

function limitInfo(o, settings) {
  const s = o.student || {};
  return {
    mode: settings.paymentMode,
    limit: settings.moneyLimit,
    dues: s.dues,
    walletBalance: s.walletBalance,
    total: o.total,
    projected: settings.paymentMode === 'wallet' ? s.walletBalance - o.total : s.dues + o.total
  };
}

function OrderBill({ order, onAccept, onReject, busy }) {
  const settings = useShop((s) => s.settings);
  const showLimit = useUI((s) => s.showLimit);
  const blocked = order.status === 'pending' && overLimit(order.student, order.total, settings);
  const s = order.student;

  return (
    <BillCard
      order={order}
      header={
        <div className="mb-3 rounded-lg bg-cream px-3 py-2 text-xs">
          <div className="font-bold">{s?.name} <span className="font-normal text-ink/55">· {s?.admissionNo}</span></div>
          <div className="text-ink/60">Dues <Money value={s?.dues || 0} /> · Wallet <Money value={s?.walletBalance || 0} />{!s?.isActive && <b className="ml-1 text-brick">· DEACTIVATED</b>}</div>
        </div>
      }
      actions={
        order.status === 'pending' && (
          <div className="space-y-2">
            {blocked && (
              <button className="w-full rounded-lg bg-brick/10 px-3 py-2 text-left text-xs font-bold text-brick" onClick={() => showLimit(limitInfo(order, settings))}>
                ⛔ {LIMIT_MESSAGE}. Tap for details.
              </button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-ghost" onClick={() => onReject(order)} disabled={busy}>Reject</button>
              <button className="btn btn-pine" onClick={() => onAccept(order)} disabled={blocked || busy} title={blocked ? LIMIT_MESSAGE : 'Accept order'}>Accept</button>
            </div>
          </div>
        )
      }
    />
  );
}

export default function OrderTaking() {
  const { pending, loaded } = useAdmin();
  const sections = useShop((s) => s.settings.sections);
  const settings = useShop((s) => s.settings);
  const toast = useUI((s) => s.toast);
  const showLimit = useUI((s) => s.showLimit);
  const [view, setView] = useState('pending');
  const [history, setHistory] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState('');

  const loadHistory = useCallback(() => {
    if (view === 'pending') return;
    setHistory(null);
    api.get(`/orders?status=${view}&limit=100`).then(setHistory).catch((e) => toast(e.message, 'error'));
  }, [view, toast]);
  useEffect(loadHistory, [loadHistory]);

  const refreshPending = () => useAdmin.getState().loadPending().catch(() => {});

  const accept = async (o) => {
    setBusyId(o._id);
    try {
      await api.patch(`/orders/${o._id}/accept`);
      useAdmin.getState().upsert({ ...o, status: 'accepted' });
      toast(`Accepted · ${o.student?.name}`, 'success');
    } catch (e) {
      if (e.code === 'LIMIT_EXCEEDED') showLimit(e.details);
      else toast(e.message, 'error');
      refreshPending();
    } finally {
      setBusyId('');
    }
  };

  const confirmReject = async () => {
    const o = rejecting;
    setBusyId(o._id);
    try {
      await api.patch(`/orders/${o._id}/reject`, { reason });
      useAdmin.getState().upsert({ ...o, status: 'rejected' });
      toast('Order rejected', 'info');
      setRejecting(null);
      setReason('');
    } catch (e) {
      toast(e.message, 'error');
      refreshPending();
    } finally {
      setBusyId('');
    }
  };

  const list = view === 'pending' ? pending : history;
  const known = new Set(sections);
  const groups = [...sections, ...[...new Set((list || []).map((o) => o.section))].filter((s) => !known.has(s))];

  return (
    <section aria-labelledby="ot-h">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="ot-h" className="font-display text-3xl font-black">Order taking</h2>
          <p className="text-sm text-ink/60">Orders arrive live, grouped by section. Accept is blocked when the student is over the limit.</p>
        </div>
        <div className="flex gap-1 rounded-full bg-cream p-1">
          {['pending', 'accepted', 'rejected'].map((v) => (
            <button key={v} onClick={() => setView(v)} className={`rounded-full px-4 py-1.5 text-sm font-bold capitalize ${view === v ? 'bg-coral text-white' : ''}`}>{v}{v === 'pending' && ` (${pending.length})`}</button>
          ))}
        </div>
      </div>

      {(view === 'pending' ? !loaded : !history) ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-64" />)}</div>
      ) : list.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-ink/15 p-12 text-center text-ink/55">{view === 'pending' ? 'No pending orders. New ones will appear here instantly.' : `No ${view} orders yet.`}</p>
      ) : (
        <div className="space-y-8">
          {groups.map((sec) => {
            const items = list.filter((o) => o.section === sec);
            if (!items.length) return null;
            return (
              <div key={sec}>
                <h3 className="mb-3 flex items-center gap-2 font-display text-xl font-black">
                  {sec} <span className="rounded-full bg-coral px-2.5 py-0.5 font-mono text-xs font-medium text-white">{items.length}</span>
                </h3>
                <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  <AnimatePresence initial={false}>
                    {items.map((o) => (
                      <motion.div key={o._id} layout initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }}>
                        <OrderBill order={o} busy={busyId === o._id} onAccept={accept} onReject={setRejecting} />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title="Reject this order?">
        <label className="label" htmlFor="rr">Reason (shown to the student)</label>
        <input id="rr" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Item just ran out" maxLength={200} />
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button className="btn btn-ghost" onClick={() => setRejecting(null)}>Cancel</button>
          <button className="btn btn-danger" onClick={confirmReject} disabled={busyId === rejecting?._id}>Reject</button>
        </div>
      </Modal>
    </section>
  );
}
