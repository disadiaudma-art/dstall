import { useEffect, useState } from 'react';
import { api, imgSrc } from '../../lib/api.js';
import { useShop } from '../../store/shop.js';
import { useUI } from '../../store/ui.js';
import { Modal } from '../../components/overlays.jsx';
import { Money, Skeleton } from '../../components/ui.jsx';
import { StockBadge } from '../../components/ProductCard.jsx';

const EMPTY = { name: '', price: '', stock: '', isActive: true, imageUrl: '' };

function ProductForm({ product, onClose, onSaved }) {
  const toast = useUI((s) => s.toast);
  const [f, setF] = useState(product ? { name: product.name, price: product.price, stock: product.stock, isActive: product.isActive, imageUrl: product.image?.startsWith('data:') ? '' : product.image || '' } : EMPTY);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(product?.image ? imgSrc(product.image) : '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('name', f.name);
      fd.append('price', f.price);
      fd.append('stock', f.stock);
      fd.append('isActive', String(f.isActive));
      if (file) fd.append('image', file);
      else if (f.imageUrl) fd.append('imageUrl', f.imageUrl);
      if (product) await api.putForm(`/products/${product._id}`, fd);
      else await api.postForm('/products', fd);
      toast(product ? 'Product updated' : 'Product added', 'success');
      onSaved();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-mist text-3xl">{preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : '🛍️'}</div>
        <div className="flex-1">
          <label className="label" htmlFor="pf-img">Photo (JPG, PNG, WEBP · max 3 MB)</label>
          <input id="pf-img" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-bold file:text-paper" onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="pf-url">…or image URL</label>
        <input id="pf-url" className="input" value={f.imageUrl} onChange={set('imageUrl')} placeholder="https://…" disabled={!!file} />
      </div>
      <div>
        <label className="label" htmlFor="pf-name">Name</label>
        <input id="pf-name" className="input" value={f.name} onChange={set('name')} required maxLength={80} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="pf-price">Price</label><input id="pf-price" className="input" type="number" min="0" step="0.5" value={f.price} onChange={set('price')} required /></div>
        <div><label className="label" htmlFor="pf-stock">Stock count</label><input id="pf-stock" className="input" type="number" min="0" step="1" value={f.stock} onChange={set('stock')} required /></div>
      </div>
      <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-4 w-4 accent-pine" checked={f.isActive} onChange={set('isActive')} /> Visible on the shelves</label>
      <div className="grid grid-cols-2 gap-2 pt-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-coral" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  );
}

export default function StockRegister() {
  const { products, refreshProducts, settings } = useShop();
  const toast = useUI((s) => s.toast);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // product | 'new' | null
  const [del, setDel] = useState(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    refreshProducts(true).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  }, [refreshProducts, toast]);

  const reload = () => refreshProducts(true).catch(() => {});
  const shown = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));

  const remove = async () => {
    try {
      await api.del(`/products/${del._id}`);
      toast('Product deleted', 'info');
      setDel(null);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <section aria-labelledby="st-h">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="st-h" className="font-display text-3xl font-black">Stock register</h2>
          <p className="text-sm text-ink/60">Counts drop automatically on accepted orders. Low-stock threshold: {settings.lowStockThreshold}.</p>
        </div>
        <div className="flex gap-2">
          <input className="input !w-48" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" />
          <button className="btn btn-coral" onClick={() => setEditing('new')}>+ Add product</button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <ul className="divide-y divide-ink/8">
          {loading && Array.from({ length: 6 }).map((_, i) => <li key={i} className="p-3"><Skeleton className="h-14" /></li>)}
          {!loading && shown.map((p) => (
            <li key={p._id} className={`flex flex-wrap items-center gap-3 p-3 ${p.isActive === false ? 'opacity-55' : ''}`}>
              <img src={imgSrc(p.image)} alt="" className="h-14 w-14 rounded-xl object-cover" />
              <div className="min-w-0 flex-1 basis-40">
                <div className="truncate font-bold">{p.name}{p.isActive === false && <span className="ml-2 rounded bg-ink/10 px-1.5 py-0.5 text-[10px] uppercase">hidden</span>}</div>
                <Money value={p.price} className="font-mono text-sm text-pine" />
              </div>
              <div className="w-28"><StockBadge product={p} /></div>
              <div className="flex gap-2">
                <button className="btn btn-ghost !px-4 !py-2" onClick={() => setEditing(p)}>Edit</button>
                <button className="btn btn-ghost !px-4 !py-2 !text-brick" onClick={() => setDel(p)}>Delete</button>
              </div>
            </li>
          ))}
          {!loading && shown.length === 0 && <li className="p-10 text-center text-ink/55">No products.</li>}
        </ul>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Add product' : 'Edit product'}>
        {editing && <ProductForm product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      </Modal>
      <Modal open={!!del} onClose={() => setDel(null)} title="Delete product?">
        <p className="text-sm text-ink/70">“{del?.name}” will be removed from the shelves. Past bills keep their item names and prices.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button className="btn btn-ghost" onClick={() => setDel(null)}>Cancel</button>
          <button className="btn btn-danger" onClick={remove}>Delete</button>
        </div>
      </Modal>
    </section>
  );
}
