import { create } from 'zustand';

// cart: { [productId]: qty }. Shared by the home shelves and the student portal.
export const useCart = create((set, get) => ({
  items: {},
  open: false,
  setOpen: (open) => set({ open }),
  add(id, max) {
    const cur = get().items[id] || 0;
    if (cur >= max) return false;
    set({ items: { ...get().items, [id]: cur + 1 } });
    return true;
  },
  remove(id) {
    const items = { ...get().items };
    if (!items[id]) return;
    if (items[id] <= 1) delete items[id];
    else items[id] -= 1;
    set({ items });
  },
  set(id, qty) {
    const items = { ...get().items };
    if (qty <= 0) delete items[id];
    else items[id] = qty;
    set({ items });
  },
  clear: () => set({ items: {} }),
  // Drop lines that no longer exist or exceed live stock (called when stock changes)
  reconcile(products) {
    const items = { ...get().items };
    let changed = false;
    for (const [id, qty] of Object.entries(items)) {
      const p = products.find((x) => String(x._id) === id);
      if (!p || p.stock <= 0) {
        delete items[id];
        changed = true;
      } else if (qty > p.stock) {
        items[id] = p.stock;
        changed = true;
      }
    }
    if (changed) set({ items });
  }
}));

export function cartLines(items, products) {
  const lines = [];
  for (const [id, qty] of Object.entries(items)) {
    const p = products.find((x) => String(x._id) === id);
    if (p) lines.push({ product: p, qty });
  }
  const total = Math.round(lines.reduce((s, l) => s + l.product.price * l.qty, 0) * 100) / 100;
  const count = lines.reduce((s, l) => s + l.qty, 0);
  return { lines, total, count };
}
