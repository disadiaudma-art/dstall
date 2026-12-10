import { create } from 'zustand';

let id = 0;

export const useUI = create((set, get) => ({
  toasts: [],
  limitAlert: null, // { dues, limit, total, projected, mode }
  stockAlerts: [], // admin out-of-stock / low-stock notifications
  toast(message, tone = 'info') {
    const t = { id: ++id, message, tone };
    set((s) => ({ toasts: [...s.toasts.slice(-3), t] }));
    setTimeout(() => get().dismiss(t.id), 4200);
  },
  dismiss: (tid) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== tid) })),
  showLimit: (limitAlert) => set({ limitAlert }),
  hideLimit: () => set({ limitAlert: null }),
  pushStockAlert(a) {
    set((s) => ({ stockAlerts: [{ ...a, at: Date.now(), key: ++id }, ...s.stockAlerts.filter((x) => x.productId !== a.productId)].slice(0, 20) }));
  },
  clearStockAlert: (key) => set((s) => ({ stockAlerts: s.stockAlerts.filter((a) => a.key !== key) }))
}));
