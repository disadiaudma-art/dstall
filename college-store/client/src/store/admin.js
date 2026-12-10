import { create } from 'zustand';
import { api } from '../lib/api.js';

// Shared by the admin layout (tab badges) and the Order Taking panel so both stay in sync via sockets.
export const useAdmin = create((set, get) => ({
  pending: [],
  loaded: false,
  async loadPending() {
    const pending = await api.get('/orders?status=pending&limit=500');
    set({ pending, loaded: true });
  },
  upsert(order) {
    const rest = get().pending.filter((o) => o._id !== order._id);
    set({ pending: order.status === 'pending' ? [order, ...rest].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) : rest });
  }
}));
