import { useEffect, useState } from 'react';
import { useShop } from '../store/shop.js';
import Hero from '../sections/Hero.jsx';
import Shelves from '../sections/Shelves.jsx';
import YourTab from '../sections/YourTab.jsx';
import ClosingTime from '../sections/ClosingTime.jsx';
import { Navbar } from '../components/Navbar.jsx';

const CHAPTERS = [
  { id: 'chapter-1', label: 'Morning rush' },
  { id: 'chapter-2', label: 'Shelves' },
  { id: 'chapter-3', label: 'Your tab' },
  { id: 'chapter-4', label: 'Closing time' }
];

function ChapterNav() {
  const [active, setActive] = useState('chapter-1');
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' }
    );
    CHAPTERS.forEach((c) => {
      const el = document.getElementById(c.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  return (
    <nav aria-label="Story chapters" className="fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 xl:flex">
      {CHAPTERS.map((c, i) => (
        <a key={c.id} href={`#${c.id}`} className="group flex items-center gap-3" aria-current={active === c.id}>
          <span className="rounded-full bg-ink px-2.5 py-1 font-mono text-[10px] uppercase tracking-widest text-paper opacity-0 transition group-hover:opacity-100">{c.label}</span>
          <span className={`block rounded-full border-2 border-coral transition-all ${active === c.id ? 'h-6 w-3 bg-coral' : 'h-3 w-3 bg-paper'}`}>
            <span className="sr-only">{i + 1}. {c.label}</span>
          </span>
        </a>
      ))}
    </nav>
  );
}

export default function Home() {
  const load = useShop((s) => s.load);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <Navbar />
      <ChapterNav />
      <main>
        <Hero />
        <Shelves />
        <YourTab />
      </main>
      <ClosingTime />
    </>
  );
}
