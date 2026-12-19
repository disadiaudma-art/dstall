import { create } from 'zustand';
import { api } from '../lib/api.js';
import { useAuth } from './auth.js';

export const useStudent = create((set) => ({
  data: null, // { orders, totals }
  txns: null,
  async load() {
    api.get('/orders/mine').then((data) => set({ data })).catch(() => {});
    api.get('/auth/transactions').then((r) => set({ txns: r.transactions })).catch(() => {});
    api.get('/auth/me').then((r) => r.role === 'student' && useAuth.getState().setUser(r.user)).catch(() => {});
  },
  reset: () => set({ data: null, txns: null })
}));
