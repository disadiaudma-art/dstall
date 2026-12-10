import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useShop } from '../store/shop.js';
import { useAuth } from '../store/auth.js';
import { hasWebGL, useIsMobile, useReducedMotion } from '../lib/motion.js';

gsap.registerPlugin(ScrollTrigger);
const StoreScene = lazy(() => import('../three/StoreScene.jsx'));

/** Flat, animation-free storefront for reduced motion, no WebGL, or while the 3D bundle loads. */
function StaticStore({ name }) {
  return (
    <svg viewBox="0 0 400 300" className="mx-auto h-full max-h-[460px] w-full" role="img" aria-label={`${name} storefront`}>
      <ellipse cx="200" cy="270" rx="170" ry="18" fill="#D8E2DC" />
      <rect x="60" y="80" width="280" height="180" rx="6" fill="#FAF8F5" stroke="#2D3A3A" strokeWidth="3" />
      <rect x="95" y="120" width="210" height="140" fill="#3B2F25" />
      <rect x="95" y="120" width="210" height="140" fill="#C97A2B" opacity=".35" />
      {[150, 190, 230].map((y) => (
        <g key={y}>
          <rect x="105" y={y} width="190" height="4" fill="#8C5F3B" />
          {Array.from({ length: 8 }).map((_, i) => (
            <rect key={i} x={110 + i * 23} y={y - 16} width="15" height="16" fill={['#E07A5F', '#C97A2B', '#6B8A7A', '#B55D47'][i % 4]} />
          ))}
        </g>
      ))}
      <rect x="60" y="40" width="280" height="40" fill="#2D3A3A" />
      <text x="200" y="68" textAnchor="middle" fontFamily="Fraunces, serif" fontWeight="900" fontSize="26" fill="#FAF8F5">{name.toUpperCase()}</text>
      {Array.from({ length: 10 }).map((_, i) => (
        <rect key={i} x={60 + i * 28} y="86" width="28" height="26" fill={i % 2 ? '#FAF8F5' : '#E07A5F'} />
      ))}
    </svg>
  );
}

export default function Hero({ onProgress }) {
  const settings = useShop((s) => s.settings);
  const role = useAuth((s) => s.role);
  const reduced = useReducedMotion();
  const mobile = useIsMobile();
  const [webgl] = useState(() => hasWebGL());
  const wrap = useRef(null);
  const scroll = useRef(0);
  const text = useRef(null);
  const use3D = webgl && !reduced;

  useEffect(() => {
    if (reduced) return;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: wrap.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          scroll.current = self.progress;
          onProgress?.(self.progress);
        }
      });
      // headline fades and lifts away as the camera pushes into the shop
      gsap.to(text.current, {
        yPercent: -30,
        opacity: 0,
        ease: 'none',
        scrollTrigger: { trigger: wrap.current, start: 'top top', end: '45% top', scrub: true }
      });
    }, wrap);
    return () => ctx.revert();
  }, [reduced, onProgress]);

  const words = ['A', 'day', 'at', 'the', 'college', 'store.'];

  return (
    <section id="chapter-1" ref={wrap} className={`relative ${use3D ? 'h-[170vh]' : ''}`} aria-labelledby="hero-title">
      <div className={`${use3D ? 'sticky top-0' : ''} relative flex min-h-[100svh] flex-col overflow-hidden`}>
        <div className="absolute inset-0 -z-0 bg-gradient-to-b from-paper via-paper to-mist/60">
          {use3D ? (
            <Suspense fallback={<StaticStore name={settings.storeName} />}>
              <StoreScene scroll={scroll} storeName={settings.storeName} mobile={mobile} storeOpen={settings.storeOpen} />
            </Suspense>
          ) : (
            <div className="flex h-full items-end justify-center pb-10 pt-72 sm:items-center sm:pt-24">
              <StaticStore name={settings.storeName} />
            </div>
          )}
        </div>

        <div ref={text} className="pointer-events-none relative z-10 mx-auto w-full max-w-7xl px-4 pt-10 sm:px-6 sm:pt-16">
          <motion.p initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="kicker">
            Chapter 01 · Morning rush
          </motion.p>
          <h1 id="hero-title" className="h-display mt-3 max-w-3xl text-[clamp(2.6rem,9vw,6.5rem)]">
            {words.map((w, i) => (
              <span key={i} className="inline-block overflow-hidden pb-1 align-bottom">
                <motion.span
                  className="mr-[.22em] inline-block"
                  initial={reduced ? false : { y: '110%' }}
                  animate={{ y: 0 }}
                  transition={{ delay: 0.35 + i * 0.09, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                >
                  {w === 'college' ? <em className="not-italic text-coral">{w}</em> : w}
                </motion.span>
              </span>
            ))}
          </h1>
          <motion.p initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="mt-5 max-w-md text-base text-ink/70 sm:text-lg">
            {settings.storeOpen
              ? 'The shutter is up. Snacks, sweets and drinks, live from the shelf, straight to your hostel tab.'
              : 'The shutter is down for now. Come back when we open: the shelves will be stocked.'}
          </motion.p>
          <motion.div initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4 }} className="pointer-events-auto mt-7 flex flex-wrap gap-3">
            <a href="#chapter-2" className="btn btn-coral !px-7 !py-3.5 text-base">Browse the shelves ↓</a>
            {role === 'student' ? (
              <Link to="/student" className="btn btn-ink !px-7 !py-3.5 text-base">Open my store</Link>
            ) : role === 'admin' ? (
              <Link to="/admin" className="btn btn-ink !px-7 !py-3.5 text-base">Admin panel</Link>
            ) : (
              <Link to="/login" className="btn btn-ink !px-7 !py-3.5 text-base">Student login</Link>
            )}
          </motion.div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center" aria-hidden>
          <motion.div animate={reduced ? undefined : { y: [0, 8, 0] }} transition={{ repeat: Infinity, duration: 1.8 }} className="flex flex-col items-center gap-1 font-mono text-[10px] uppercase tracking-[.3em] text-ink/50">
            Scroll
            <span className="h-8 w-px bg-ink/40" />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
