import { create } from 'zustand';
import { api } from '../lib/api.js';

const DEFAULT_SETTINGS = {
  moneyLimit: 150,
  lowStockThreshold: 5,
  storeName: 'D STALL',
  logoUrl: '',
  currencySymbol: '₹',
  sections: ['Sidra', 'Usra', 'Wafd', 'Widad', 'Ithihad', 'Ifada'],
  storeOpen: true,
  paymentMode: 'dues'
};

export const useShop = create((set, get) => ({
  settings: DEFAULT_SETTINGS,
  products: [],
  loading: true,
  error: '',
  async load() {
    set({ loading: true, error: '' });
    try {
      const [settings, products] = await Promise.all([api.get('/settings'), api.get('/products')]);
      set({ settings, products, loading: false });
    } catch (e) {
      set({ loading: false, error: e.message });
    }
  },
  async refreshProducts(all = false) {
    const products = await api.get(`/products${all ? '?all=1' : ''}`);
    set({ products });
  },
  setSettings: (settings) => set({ settings }),
  patchStock(list) {
    const map = new Map(list.map((p) => [String(p._id), p.stock]));
    set({ products: get().products.map((p) => (map.has(String(p._id)) ? { ...p, stock: map.get(String(p._id)) } : p)) });
  }
}));
