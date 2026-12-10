import { create } from 'zustand';
import { api } from '../lib/api.js';

export const useAuth = create((set) => ({
  user: null,
  role: null, // 'student' | 'admin' | null
  ready: false,
  async init() {
    try {
      const { role, user } = await api.get('/auth/me');
      set({ role, user, ready: true });
    } catch {
      set({ role: null, user: null, ready: true });
    }
  },
  async login(identifier, password) {
    const { role, user } = await api.post('/auth/login', { identifier, password });
    set({ role, user, ready: true });
    return role;
  },
  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      set({ role: null, user: null });
    }
  },
  setUser: (user) => set({ user })
}));
