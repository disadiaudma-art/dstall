import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useShop } from '../../store/shop.js';
import { useUI } from '../../store/ui.js';
import { Modal } from '../../components/overlays.jsx';
import { Money, Skeleton } from '../../components/ui.jsx';

function AdminPassword() {
  const toast = useUI((s) => s.toast);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);

  const changePassword = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/auth/change-password', { current, next });
      toast('Admin password changed.', 'success');
      setCurrent('');
      setNext('');
    } catch (err) {
      toast(err.message || 'Could not change password.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={changePassword} className="card space-y-3 p-5">
      <h3 className="font-display text-xl font-black">Admin password</h3>
      <div>
        <label className="label" htmlFor="admin-current-password">Current password</label>
        <input id="admin-current-password" type="password" className="input" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
      </div>
      <div>
        <label className="label" htmlFor="admin-next-password">New password</label>
        <input id="admin-next-password" type="password" className="input" value={next} onChange={(e) => setNext(e.target.value)} maxLength={128} autoComplete="new-password" required />
      </div>
      <button className="btn btn-coral" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
    </form>
  );
}

function StoreSettings() {
  const { settings, setSettings } = useShop();
  const toast = useUI((s) => s.toast);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setF({ ...settings, sectionsText: settings.sections.join('\n') }); }, [settings]);
  if (!f) return <Skeleton className="h-80" />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const sections = f.sectionsText.split('\n').map((s) => s.trim()).filter(Boolean);
      const s = await api.put('/settings', {
        moneyLimit: Number(f.moneyLimit),
        lowStockThreshold: Number(f.lowStockThreshold),
        storeName: f.storeName,
        logoUrl: f.logoUrl || '',
        currencySymbol: f.currencySymbol,
        sections,
        storeOpen: f.storeOpen,
        paymentMode: f.paymentMode
      });
      setSettings(s);
      toast('Settings saved. Applied everywhere immediately.', 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="card space-y-5 p-5">
      <div className={`flex items-center justify-between gap-3 rounded-2xl p-4 ${f.storeOpen ? 'bg-pine/10' : 'bg-brick/10'}`}>
        <div>
          <div className="font-display text-xl font-black">{f.storeOpen ? 'Store is OPEN' : 'Store is CLOSED'}</div>
          <div className="text-sm text-ink/60">{f.storeOpen ? 'Students can order.' : 'Online orders are blocked until you reopen.'}</div>
        </div>
        <button type="button" role="switch" aria-checked={f.storeOpen} aria-label="Store open" onClick={() => setF({ ...f, storeOpen: !f.storeOpen })} className={`relative h-8 w-14 rounded-full transition ${f.storeOpen ? 'bg-pine' : 'bg-ink/30'}`}>
          <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${f.storeOpen ? 'left-7' : 'left-1'}`} />
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="s-limit">Money limit</label><input id="s-limit" className="input" type="number" min="0" step="1" value={f.moneyLimit} onChange={set('moneyLimit')} required /></div>
        <div><label className="label" htmlFor="s-low">Low-stock threshold</label><input id="s-low" className="input" type="number" min="0" step="1" value={f.lowStockThreshold} onChange={set('lowStockThreshold')} required /></div>
        <div><label className="label" htmlFor="s-name">Store name</label><input id="s-name" className="input" value={f.storeName} onChange={set('storeName')} required maxLength={60} /></div>
        <div><label className="label" htmlFor="s-cur">Currency symbol</label><input id="s-cur" className="input" value={f.currencySymbol} onChange={set('currencySymbol')} required maxLength={4} /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="s-logo">Logo URL (optional)</label><input id="s-logo" className="input" value={f.logoUrl || ''} onChange={set('logoUrl')} placeholder="https://…" /></div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="s-mode">What does the limit control?</label>
          <select id="s-mode" className="input" value={f.paymentMode} onChange={set('paymentMode')}>
            <option value="dues">Dues: students buy on tab; outstanding dues + order must stay within the limit</option>
            <option value="wallet">Wallet: purchases are paid from the prepaid wallet balance</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="s-sec">Section names (one per line)</label>
          <textarea id="s-sec" className="input min-h-[140px] font-mono" value={f.sectionsText} onChange={set('sectionsText')} />
        </div>
      </div>
      <button className="btn btn-coral" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
    </form>
  );
}

function StudentAdmin() {
  const sections = useShop((s) => s.settings.sections);
  const toast = useUI((s) => s.toast);
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const [reset, setReset] = useState(null);
  const [pw, setPw] = useState('');
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importReport, setImportReport] = useState(null);
  const [nf, setNf] = useState({ admissionNo: '', name: '', section: sections[0] || '', password: '' });

  const load = () => api.get('/students').then((students) => { setList(students); return students; }).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const importCsv = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const form = new FormData();
    form.append('file', file);
    setImporting(true);
    setImportReport(null);
    try {
      const report = await api.postForm('/students/import', form);
      setImportReport(report);
      await load();
      toast(`Imported ${report.imported}; skipped ${report.skipped}.`, report.skipped ? 'warn' : 'success');
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setImporting(false);
    }
  };

  const toggle = async (s) => {
    try {
      const u = await api.patch(`/students/${s._id}`, { isActive: !s.isActive });
      setList((l) => l.map((x) => (x._id === u._id ? u : x)));
      toast(u.isActive ? `${u.name} activated` : `${u.name} deactivated`, 'info');
    } catch (e) { toast(e.message, 'error'); }
  };
  const doReset = async () => {
    try {
      await api.post(`/students/${reset._id}/reset-password`, { password: pw });
      toast(`Password reset for ${reset.name}`, 'success');
      setReset(null); setPw('');
    } catch (e) { toast(e.message, 'error'); }
  };
  const create = async (e) => {
    e.preventDefault();
    try {
      await api.post('/students', nf);
      toast('Student added', 'success');
      setAdding(false);
      setNf({ admissionNo: '', name: '', section: sections[0] || '', password: '' });
      load();
    } catch (err) { toast(err.message, 'error'); }
  };

  const shown = (list || []).filter((s) => `${s.name} ${s.admissionNo}`.toLowerCase().includes(q.toLowerCase()));
  const gen = () => setPw(Math.random().toString(36).slice(2, 10));

  return (
    <div className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-2xl font-black">Students {list && <span className="font-mono text-sm font-normal text-ink/50">({list.length})</span>}</h3>
        <div className="flex gap-2">
          <input className="input !w-48" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students" />
          <label className={`btn btn-ghost cursor-pointer ${importing ? 'pointer-events-none opacity-50' : ''}`}>
            {importing ? 'Importing…' : 'Import CSV'}
            <input type="file" accept=".csv,text/csv" className="hidden" disabled={importing} onChange={importCsv} />
          </label>
          <button className="btn btn-ink" onClick={() => setAdding(true)}>+ Add</button>
        </div>
      </div>
      <p className="mb-4 text-xs text-ink/55">CSV columns: admissionNo, name, section, password, walletBalance, dues. Duplicate admission numbers are skipped.</p>
      {importReport && (
        <div className="mb-4 rounded-xl bg-cream p-3 text-sm" role="status">
          <b>Imported {importReport.imported}; skipped {importReport.skipped}.</b>
          {importReport.issues.length > 0 && (
            <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-xs text-ink/65">
              {importReport.issues.slice(0, 20).map((issue, index) => <li key={`${issue.row}-${index}`}>Row {issue.row}: {issue.message}</li>)}
              {importReport.issues.length > 20 && <li>And {importReport.issues.length - 20} more skipped rows.</li>}
            </ul>
          )}
        </div>
      )}
      {!list ? <Skeleton className="h-48" /> : (
        <ul className="max-h-[60vh] divide-y divide-ink/8 overflow-y-auto">
          {shown.map((s) => (
            <li key={s._id} className="flex flex-wrap items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1 basis-44">
                <div className={`truncate font-bold ${s.isActive ? '' : 'text-ink/40 line-through'}`}>{s.name}</div>
                <div className="text-xs text-ink/55">{s.admissionNo} · {s.section} · wallet <Money value={s.walletBalance} /> · dues <Money value={s.dues} /></div>
              </div>
              <button className="btn btn-ghost !px-3.5 !py-1.5 !text-xs" onClick={() => { setReset(s); setPw(''); }}>Reset password</button>
              <button className={`btn !px-3.5 !py-1.5 !text-xs ${s.isActive ? 'btn-ghost !text-brick' : 'btn-pine'}`} onClick={() => toggle(s)}>{s.isActive ? 'Deactivate' : 'Activate'}</button>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!reset} onClose={() => setReset(null)} title={`Reset password · ${reset?.name || ''}`}>
        <label className="label" htmlFor="np">New password (min 6)</label>
        <div className="flex gap-2"><input id="np" className="input font-mono" value={pw} onChange={(e) => setPw(e.target.value)} /><button className="btn btn-ghost" type="button" onClick={gen}>Generate</button></div>
        <p className="mt-2 text-xs text-ink/55">Give this to the student. They can change it after logging in.</p>
        <div className="mt-5 grid grid-cols-2 gap-2"><button className="btn btn-ghost" onClick={() => setReset(null)}>Cancel</button><button className="btn btn-coral" disabled={pw.length < 6} onClick={doReset}>Reset</button></div>
      </Modal>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add student">
        <form onSubmit={create} className="space-y-3">
          <div><label className="label" htmlFor="n-adm">Admission number</label><input id="n-adm" className="input" value={nf.admissionNo} onChange={(e) => setNf({ ...nf, admissionNo: e.target.value })} required /></div>
          <div><label className="label" htmlFor="n-name">Name</label><input id="n-name" className="input" value={nf.name} onChange={(e) => setNf({ ...nf, name: e.target.value })} required /></div>
          <div><label className="label" htmlFor="n-sec">Section</label><select id="n-sec" className="input" value={nf.section} onChange={(e) => setNf({ ...nf, section: e.target.value })}>{sections.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div><label className="label" htmlFor="n-pw">Password (min 6)</label><input id="n-pw" className="input font-mono" value={nf.password} onChange={(e) => setNf({ ...nf, password: e.target.value })} minLength={6} required /></div>
          <div className="grid grid-cols-2 gap-2 pt-2"><button type="button" className="btn btn-ghost" onClick={() => setAdding(false)}>Cancel</button><button className="btn btn-coral">Add student</button></div>
        </form>
      </Modal>
    </div>
  );
}

export default function Settings() {
  return (
    <section aria-labelledby="se-h">
      <h2 id="se-h" className="font-display text-3xl font-black">Settings</h2>
      <p className="mb-5 text-sm text-ink/60">Saved in the database and read by the server on every order, so changes apply instantly with no redeploy.</p>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <StoreSettings />
        <AdminPassword />
        <StudentAdmin />
      </div>
    </section>
  );
}
