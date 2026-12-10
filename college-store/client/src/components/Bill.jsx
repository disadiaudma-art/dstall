import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { fmtDate } from '../lib/format.js';
import { CountUp, Money, Stamp } from './ui.jsx';
import { useReducedMotion } from '../lib/motion.js';

const STATUS_TEXT = { pending: 'PENDING', accepted: 'ACCEPTED', rejected: 'REJECTED' };

/** Slides a receipt out of a printer slot when scrolled into view. */
export function PrinterSlot({ children, delay = 0, className = '' }) {
  const reduced = useReducedMotion();
  const ref = useRef(null);
  // Observe the fixed outer slot, not the paper: the paper starts clipped out of view and would never intersect.
  const inView = useInView(ref, { once: true, amount: 0.25 });
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <div ref={ref} className={`overflow-hidden pb-6 ${className}`} style={{ minHeight: 120 }}>
      <motion.div
        initial={{ y: '-102%' }}
        animate={{ y: inView ? 0 : '-102%' }}
        transition={{ duration: 1.5, delay, ease: [0.3, 0.7, 0.2, 1] }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/** One bill: date, items, qty, price, total, status. Optional running total for history. */
export function BillCard({ order, running, actions, header, animate = false, index = 0 }) {
  const reduced = useReducedMotion();
  const Wrap = animate && !reduced ? motion.div : 'div';
  const wrapProps =
    animate && !reduced
      ? { initial: { opacity: 0, y: 24, rotateX: -25 }, whileInView: { opacity: 1, y: 0, rotateX: 0 }, viewport: { once: true, amount: 0.2 }, transition: { delay: Math.min(index, 6) * 0.08, duration: 0.5 } }
      : {};
  return (
    <Wrap {...wrapProps} className="receipt-wrap">
      <div className="receipt p-4 text-[13px]">
        {header}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-bold">{order.billNo || 'BILL'}</div>
            <div className="text-ink/55">{fmtDate(order.createdAt)} · {order.source}</div>
          </div>
          <Stamp text={STATUS_TEXT[order.status]} size="text-xs" animateIn={false} tilt={-6} />
        </div>
        <div className="dash my-3" />
        <table className="w-full">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-ink/50">
              <th className="font-medium">Item</th>
              <th className="text-right font-medium">Qty</th>
              <th className="text-right font-medium">Price</th>
              <th className="text-right font-medium">Amt</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((it, i) => (
              <tr key={i}>
                <td className="py-0.5 pr-2">{it.name}</td>
                <td className="text-right">{it.qty}</td>
                <td className="text-right"><Money value={it.price} /></td>
                <td className="text-right"><Money value={it.price * it.qty} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="dash my-3" />
        <div className="flex justify-between text-base font-bold">
          <span>TOTAL</span>
          <Money value={order.total} />
        </div>
        {running !== undefined && (
          <div className="mt-1 flex justify-between text-ink/60">
            <span>Running total</span>
            <Money value={running} />
          </div>
        )}
        {order.status === 'rejected' && order.rejectReason && <p className="mt-2 text-brick">Reason: {order.rejectReason}</p>}
        {actions && <div className="mt-4">{actions}</div>}
      </div>
    </Wrap>
  );
}

export function TotalLine({ label = 'Total', value, big = false }) {
  return (
    <div className={`flex items-baseline justify-between ${big ? 'text-2xl' : 'text-base'} font-bold`}>
      <span>{label}</span>
      <CountUp value={value} />
    </div>
  );
}
