import gsap from 'gsap';
import { prefersReducedMotion } from './motion.js';

/** Clone a product image and fly it into the bill button. Pure decoration: never blocks the add. */
export function flyToBill(fromEl) {
  if (prefersReducedMotion() || !fromEl) return;
  const target = document.querySelector('[data-bill-target]');
  if (!target) return;
  const a = fromEl.getBoundingClientRect();
  const b = target.getBoundingClientRect();
  if (!a.width || !b.width) return;

  const clone = document.createElement('div');
  Object.assign(clone.style, {
    position: 'fixed',
    left: `${a.left}px`,
    top: `${a.top}px`,
    width: `${a.width}px`,
    height: `${a.height}px`,
    zIndex: 90,
    pointerEvents: 'none',
    borderRadius: '16px',
    backgroundImage: fromEl.tagName === 'IMG' ? `url("${fromEl.currentSrc || fromEl.src}")` : '',
    backgroundColor: '#fff',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    boxShadow: '0 12px 30px rgba(58, 20, 22,.35)'
  });
  document.body.appendChild(clone);

  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const tl = gsap.timeline({
    onComplete: () => {
      clone.remove();
      gsap.fromTo(target, { scale: 1.25 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1.2,.4)' });
    }
  });
  tl.to(clone, { y: -40, scale: 0.9, duration: 0.18, ease: 'power2.out' }).to(clone, {
    x: dx,
    y: dy,
    scale: 0.12,
    opacity: 0.4,
    rotate: 200,
    duration: 0.7,
    ease: 'power3.in'
  });
}
