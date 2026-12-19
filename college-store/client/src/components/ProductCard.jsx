import { useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useShop } from '../store/shop.js';
import { useAuth } from '../store/auth.js';
import { useCart } from '../store/cart.js';
import { useUI } from '../store/ui.js';
import { Money, Stamp } from './ui.jsx';
import { imgSrc } from '../lib/api.js';
import { stockState } from '../lib/format.js';
import { flyToBill } from '../lib/fly.js';
import { useReducedMotion } from '../lib/motion.js';

/** Card that tilts toward the pointer in 3D. Disabled for reduced motion and touch. */
export function TiltCard({ children, className = '', max = 11, disabled = false }) {
  const reduced = useReducedMotion();
  const ref = useRef(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 220, damping: 18 });
  const sy = useSpring(my, { stiffness: 220, damping: 18 });
  const rotateY = useTransform(sx, [-0.5, 0.5], [-max, max]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [max, -max]);
  const glareX = useTransform(sx, [-0.5, 0.5], [20, 80]);
  const glareBg = useTransform(glareX, (g) => `radial-gradient(circle at ${g}% 0%, rgba(255,255,255,.35), transparent 55%)`);
  const off = reduced || disabled;

  const onMove = (e) => {
    if (off || e.pointerType === 'touch') return;
    const r = ref.current.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <div className="tilt-scene">
      <motion.div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        style={off ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        whileHover={off ? undefined : { y: -6, scale: 1.02 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className={`relative ${className}`}
      >
        {children}
        {!off && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity group-hover:opacity-100"
            style={{ background: glareBg }}
          />
        )}
      </motion.div>
    </div>
  );
}

export function StockBadge({ product }) {
  const threshold = useShop((s) => s.settings.lowStockThreshold);
  const st = stockState(product, threshold);
  if (st === 'out') return <span className="rounded-full bg-brick/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-brick">Out of stock</span>;
  if (st === 'low') return <span className="rounded-full bg-ochre/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-ochre">Only {product.stock} left</span>;
  return <span className="rounded-full bg-pine/12 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-pine">In stock · {product.stock}</span>;
}

/** Product on a shelf. Guests: Order redirects to login. Students: +/- with items flying to the bill. */
export function ProductCard({ product }) {
  const navigate = useNavigate();
  const role = useAuth((s) => s.role);
  const storeOpen = useShop((s) => s.settings.storeOpen);
  const qty = useCart((s) => s.items[product._id] || 0);
  const add = useCart((s) => s.add);
  const remove = useCart((s) => s.remove);
  const toast = useUI((s) => s.toast);
  const imgRef = useRef(null);
  const out = product.stock <= 0;

  const onAdd = () => {
    if (!role) return navigate('/login', { state: { from: '/student/order', reason: 'order' } });
    if (role === 'admin') return toast('Use the Billing tab to make counter sales.', 'info');
    if (!storeOpen) return toast('The store is closed right now.', 'warn');
    if (!add(product._id, product.stock)) return toast(`Only ${product.stock} of ${product.name} available.`, 'warn');
    flyToBill(imgRef.current);
  };

  return (
    <TiltCard className="group h-full" disabled={out}>
      <article className={`card relative flex h-full flex-col overflow-hidden transition-[filter,opacity] duration-700 ${out ? 'opacity-60 grayscale' : ''}`}>
        <div className="relative aspect-[10/7] overflow-hidden bg-mist" style={{ transform: 'translateZ(20px)' }}>
          {product.image ? (
            <img ref={imgRef} src={imgSrc(product.image)} alt={product.name} loading="lazy" className="h-full w-full object-cover" draggable="false" />
          ) : (
            <div ref={imgRef} className="flex h-full items-center justify-center text-5xl">🛍️</div>
          )}
          {out && (
            <div className="absolute inset-0 flex items-center justify-center bg-paper/55">
              <Stamp text="SOLD OUT" size="text-2xl sm:text-3xl" tilt={-14} />
            </div>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2 p-4" style={{ transform: 'translateZ(30px)' }}>
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-display text-lg font-bold leading-tight">{product.name}</h3>
            <Money value={product.price} className="shrink-0 font-mono text-lg font-medium text-pine" />
          </div>
          <StockBadge product={product} />
          <div className="mt-auto pt-2">
            {qty > 0 && role === 'student' ? (
              <div className="flex items-center justify-between rounded-full bg-coral px-2 py-1 text-paper">
                <button className="h-9 w-9 rounded-full text-xl hover:bg-white/15" onClick={() => remove(product._id)} aria-label={`Remove one ${product.name}`}>−</button>
                <span className="font-mono text-base font-medium" aria-live="polite">{qty}</span>
                <button className="h-9 w-9 rounded-full text-xl hover:bg-white/15 disabled:opacity-30" onClick={onAdd} disabled={qty >= product.stock} aria-label={`Add one ${product.name}`}>+</button>
              </div>
            ) : (
              <button className="btn btn-coral w-full" onClick={onAdd} disabled={out}>
                {out ? 'Unavailable' : role === 'student' ? 'Add to bill' : 'Order'}
              </button>
            )}
          </div>
        </div>
      </article>
    </TiltCard>
  );
}
