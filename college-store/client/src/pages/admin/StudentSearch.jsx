import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { Money } from '../../components/ui.jsx';

/** Debounced student lookup by admission number or name. Calls onSelect(student). */
export default function StudentSearch({ onSelect, label = 'Student (admission number or name)' }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);

  useEffect(() => {
    if (!q.trim()) return setResults([]);
    const t = setTimeout(() => api.get(`/students/search?q=${encodeURIComponent(q.trim())}`).then(setResults).catch(() => {}), 220);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <div className="relative">
      <label className="label" htmlFor="bulk-stu">{label}</label>
      <input id="bulk-stu" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search ADM1001 or a name…" autoComplete="off" />
      {results.length > 0 && (
        <ul className="absolute inset-x-0 top-[68px] z-20 max-h-72 overflow-y-auto rounded-xl border border-ink/10 bg-white shadow-lift">
          {results.map((s) => (
            <li key={s._id}>
              <button
                className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-cream disabled:opacity-40"
                disabled={!s.isActive}
                onClick={() => { onSelect(s); setQ(''); setResults([]); }}
              >
                <span><b>{s.name}</b> <span className="text-xs text-ink/55">{s.admissionNo} · {s.section}{!s.isActive && ' · deactivated'}</span></span>
                <span className="font-mono text-xs">dues <Money value={s.dues} /></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
