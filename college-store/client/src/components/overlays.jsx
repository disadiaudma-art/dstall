import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useUI } from '../store/ui.js';
import { Money } from './ui.jsx';
import { LIMIT_MESSAGE } from '../lib/format.js';

export function Modal({ open, onClose, children, title, wide = false }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-paper p-5 shadow-lift sm:rounded-3xl sm:p-7 ${wide ? 'sm:max-w-3xl' : 'sm:max-w-md'}`}
            initial={{ y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
          >
            {title && <h3 className="mb-4 font-display text-2xl font-black">{title}</h3>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The "Limit exceeded, order not allowed" alert. Used by the student portal, billing and order-taking. */
export function LimitAlert() {
  const a = useUI((s) => s.limitAlert);
  const hide = useUI((s) => s.hideLimit);
  return (
    <Modal open={!!a} onClose={hide}>
      {a && (
        <div role="alertdialog" aria-live="assertive">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brick/15 text-2xl">⛔</div>
          <h3 className="font-display text-2xl font-black text-brick">{LIMIT_MESSAGE}</h3>
          {a.mode === 'wallet' ? (
            <p className="mt-2 text-sm text-ink/70">The wallet balance is not enough for this bill.</p>
          ) : (
            <p className="mt-2 text-sm text-ink/70">Outstanding dues plus this order must stay within the limit.</p>
          )}
          <dl className="mt-4 space-y-2 rounded-xl bg-cream p-4 font-mono text-sm">
            {a.mode === 'wallet' ? (
              <Row k="Wallet balance" v={<Money value={a.walletBalance} />} />
            ) : (
              <>
                <Row k="Outstanding dues" v={<Money value={a.dues} />} />
              </>
            )}
            <Row k="This order" v={<Money value={a.total} />} />
            {a.mode !== 'wallet' && <Row k="Limit" v={<Money value={a.limit} />} />}
            <div className="dash" />
            <Row k={a.mode === 'wallet' ? 'Shortfall' : 'Over by'} v={<b className="text-brick"><Money value={a.mode === 'wallet' ? Math.abs(a.projected) : Math.max(0, a.projected - a.limit)} /></b>} />
          </dl>
          <button className="btn btn-ink mt-5 w-full" onClick={hide}>
            Got it
          </button>
        </div>
      )}
    </Modal>
  );
}

const Row = ({ k, v }) => (
  <div className="flex justify-between gap-4">
    <dt className="text-ink/60">{k}</dt>
    <dd>{v}</dd>
  </div>
);

const TONE = {
  info: 'bg-ink text-paper',
  success: 'bg-pine text-white',
  error: 'bg-brick text-white',
  warn: 'bg-ochre text-white'
};

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  const dismiss = useUI((s) => s.dismiss);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[95] flex flex-col items-center gap-2 px-3" aria-live="polite">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            initial={{ y: -30, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            onClick={() => dismiss(t.id)}
            className={`pointer-events-auto max-w-md rounded-full px-5 py-2.5 text-left text-sm font-bold shadow-lift ${TONE[t.tone] || TONE.info}`}
          >
            {t.message}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
