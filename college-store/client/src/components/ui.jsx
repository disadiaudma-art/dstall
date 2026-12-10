import { useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';
import { useShop } from '../store/shop.js';
import { money } from '../lib/format.js';
import { useReducedMotion } from '../lib/motion.js';

/** Counts a number up to its value. Falls back to the plain value when motion is reduced. */
export function CountUp({ value, money: asMoney = true, duration = 0.9, className = '' }) {
  const reduced = useReducedMotion();
  const sym = useShop((s) => s.settings.currencySymbol);
  const [shown, setShown] = useState(value);
  const prev = useRef(0);

  useEffect(() => {
    if (reduced) {
      setShown(value);
      return;
    }
    const ctrl = animate(prev.current, value, { duration, ease: 'easeOut', onUpdate: (v) => setShown(v) });
    prev.current = value;
    return () => ctrl.stop();
  }, [value, duration, reduced]);

  return <span className={className}>{asMoney ? money(shown, sym) : Math.round(shown)}</span>;
}

export function Money({ value, className = '' }) {
  const sym = useShop((s) => s.settings.currencySymbol);
  return <span className={className}>{money(value, sym)}</span>;
}

export function Skeleton({ className = '' }) {
  return <div className={`skeleton ${className}`} aria-hidden="true" />;
}

const STAMP_STYLE = {
  ACCEPTED: 'text-pine',
  PAID: 'text-pine',
  SENT: 'text-ochre',
  PENDING: 'text-ochre',
  REJECTED: 'text-brick',
  'SOLD OUT': 'text-brick'
};

export function Stamp({ text, className = '', size = 'text-xl', animateIn = true, tilt = -8 }) {
  const reduced = useReducedMotion();
  const [key] = useState(text);
  return (
    <span
      key={key}
      className={`stamp ${STAMP_STYLE[text] || 'text-ink'} ${size} ${className}`}
      style={{
        '--r': `${tilt}deg`,
        animation: animateIn && !reduced ? 'stampIn .55s cubic-bezier(.2,1.6,.4,1) both' : undefined
      }}
    >
      {text}
    </span>
  );
}
