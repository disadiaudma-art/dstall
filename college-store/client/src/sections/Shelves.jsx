import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useShop } from '../store/shop.js';
import { ProductCard } from '../components/ProductCard.jsx';
import { Skeleton } from '../components/ui.jsx';
import { useReducedMotion } from '../lib/motion.js';

gsap.registerPlugin(ScrollTrigger);

export default function Shelves() {
  const { products, loading, error, settings, load } = useShop();
  const reduced = useReducedMotion();
  const grid = useRef(null);
  const [q, setQ] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return products
      .filter((p) => (!needle || p.name.toLowerCase().includes(needle)) && (!inStockOnly || p.stock > 0))
      // sold-out items sink to the end of the shelf
      .sort((a, b) => Number(a.stock <= 0) - Number(b.stock <= 0) || a.name.localeCompare(b.name));
  }, [products, q, inStockOnly]);

  // shelves "come alive": cards rise onto the plank in a staggered wave as they enter the viewport
  useEffect(() => {
    if (reduced || loading || !grid.current) return;
    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray('.shelf-item');
      ScrollTrigger.batch(items, {
        start: 'top 92%',
        once: true,
        onEnter: (batch) =>
          gsap.fromTo(batch, { y: 70, opacity: 0, rotateX: -30, transformOrigin: '50% 100%' }, { y: 0, opacity: 1, rotateX: 0, duration: 0.8, stagger: 0.07, ease: 'back.out(1.4)' })
      });
      ScrollTrigger.refresh();
    }, grid);
    return () => ctx.revert();
  }, [reduced, loading, shown.length === 0]);

  return (
    <section id="chapter-2" className="relative bg-cream px-4 py-20 sm:px-6 sm:py-28" aria-labelledby="shelves-title">
      <div className="mx-auto max-w-7xl">
        <p className="kicker">Chapter 02 · Shelves come alive</p>
        <div className="mt-3 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <h2 id="shelves-title" className="h-display max-w-2xl text-[clamp(2.1rem,6vw,4.2rem)]">
            Everything on the shelf, <span className="text-coral">live.</span>
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <input className="input !w-full sm:!w-64" placeholder="Search the shelves…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
            <label className="flex cursor-pointer items-center gap-2 text-sm font-bold">
              <input type="checkbox" className="h-4 w-4 accent-pine" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} />
              In stock only
            </label>
          </div>
        </div>
        <p className="mt-3 max-w-xl text-ink/65">
          Stock numbers update the moment someone buys the last one. Hover a card and it leans toward you.
          {!settings.storeOpen && <b className="ml-1 text-brick">The store is closed, so ordering is paused.</b>}
        </p>

        <div ref={grid} className="shelf-grid mt-12 grid grid-cols-2 gap-x-3 gap-y-12 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {loading &&
            Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="aspect-[10/7] w-full" />
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-9 w-full" />
              </div>
            ))}
          {!loading &&
            shown.map((p) => (
              <div key={p._id} className="shelf-item">
                <ProductCard product={p} />
              </div>
            ))}
        </div>

        {!loading && error && (
          <div className="mt-10 rounded-2xl bg-brick/10 p-6 text-center">
            <p className="font-bold text-brick">{error}</p>
            <button className="btn btn-ink mt-3" onClick={load}>Try again</button>
          </div>
        )}
        {!loading && !error && shown.length === 0 && <p className="mt-10 text-center text-ink/60">Nothing on the shelf matches that.</p>}
      </div>
    </section>
  );
}
