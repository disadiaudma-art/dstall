import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useShop } from '../store/shop.js';
import { Logo } from '../components/Navbar.jsx';
import { stockState } from '../lib/format.js';
import { useReducedMotion } from '../lib/motion.js';

gsap.registerPlugin(ScrollTrigger);

const LAMP = { ok: '#F2CC8F', low: '#E9A23B', out: '#4B5A58' };

/** Chapter 4: as you scroll, the stall winds down. Lamps (one per product) switch off; sold-out ones are already dark. */
export default function ClosingTime() {
  const { products, settings } = useShop();
  const reduced = useReducedMotion();
  const root = useRef(null);
  const dusk = useRef(null);
  const lamps = products.slice(0, 18);
  const live = lamps.filter((p) => p.stock > 0).length;

  useEffect(() => {
    if (reduced || !root.current) return;
    const ctx = gsap.context(() => {
      const bulbs = gsap.utils.toArray('[data-lamp="on"]');
      const tl = gsap.timeline({
        scrollTrigger: { trigger: root.current, start: 'top 75%', end: 'bottom 85%', scrub: 0.6 }
      });
      tl.to(dusk.current, { opacity: 0.8, ease: 'none', duration: bulbs.length + 2 }, 0);
      bulbs.forEach((b, i) => {
        tl.to(b, { opacity: 0.12, scale: 0.8, boxShadow: '0 0 0 rgba(0,0,0,0)', filter: 'grayscale(1)', duration: 0.6, ease: 'power2.in' }, 1 + i * 0.9)
          .to(b, { opacity: 0.35, duration: 0.1, yoyo: true, repeat: 1 }, 1 + i * 0.9 - 0.15);
      });
      tl.fromTo('[data-bye]', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 2 }, bulbs.length - 1);
    }, root);
    return () => ctx.revert();
  }, [reduced, live, products.length]);

  return (
    <footer id="chapter-4" ref={root} className="relative overflow-hidden bg-[#1c2626] px-4 pb-10 pt-20 text-paper sm:px-6 sm:pt-28">
      <div ref={dusk} className="pointer-events-none absolute inset-0 z-0 bg-black opacity-0" aria-hidden />
      <div className="relative z-10 mx-auto max-w-7xl">
        <p className="kicker !text-ochre">Chapter 04 · Closing time</p>
        <h2 className="h-display mt-3 max-w-3xl text-[clamp(2.1rem,6vw,4.2rem)]">
          One by one, <span className="text-coral">the lights go out.</span>
        </h2>
        <p className="mt-4 max-w-lg text-paper/65">
          Each lamp is a product on the shelf. When the last one sells, its light goes dark and it fades from the shelf with a stamp.
          {' '}<b className="text-paper">{live}</b> of {lamps.length} products in stock right now.
        </p>

        <ul className="mt-10 grid grid-cols-3 gap-3 sm:grid-cols-6 lg:grid-cols-9">
          {lamps.map((p) => {
            const st = stockState(p, settings.lowStockThreshold);
            const on = st !== 'out';
            return (
              <li key={p._id} className="flex flex-col items-center gap-2 text-center">
                <span
                  data-lamp={on ? 'on' : 'off'}
                  className="h-10 w-10 rounded-full"
                  style={{
                    background: LAMP[st],
                    boxShadow: on ? `0 0 28px 8px ${LAMP[st]}88` : 'none',
                    opacity: on ? 1 : 0.5
                  }}
                  aria-hidden
                />
                <span className={`line-clamp-1 w-full text-[11px] font-bold ${on ? 'text-paper/85' : 'text-paper/35 line-through'}`}>{p.name}</span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-paper/45">{on ? `${p.stock} left` : 'sold out'}</span>
              </li>
            );
          })}
        </ul>

        <div data-bye className="mt-20 flex flex-col items-start justify-between gap-8 border-t border-paper/15 pt-8 sm:flex-row sm:items-end">
          <div>
            <Logo light />
            <p className="mt-4 max-w-xs text-sm text-paper/55">See you tomorrow morning. The shutter goes up when the first bell rings.</p>
          </div>
          <div className="flex flex-wrap gap-3 text-sm font-bold">
            <Link to="/login" className="rounded-full border border-paper/30 px-5 py-2.5 hover:bg-paper/10">Student login</Link>
            <a href="#chapter-1" className="rounded-full bg-paper px-5 py-2.5 text-ink">Back to morning ↑</a>
          </div>
        </div>
        <p className="mt-8 font-mono text-[11px] uppercase tracking-widest text-paper/35">© {new Date().getFullYear()} {settings.storeName} · College store</p>
      </div>
    </footer>
  );
}
