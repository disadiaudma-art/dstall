import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import AppShell from '../../components/AppShell.jsx';
import { useAdmin } from '../../store/admin.js';
import { useShop } from '../../store/shop.js';
import { useUI } from '../../store/ui.js';
import { useBus } from '../../lib/bus.js';
import OrderTaking from './OrderTaking.jsx';
import Billing from './Billing.jsx';
import StockRegister from './StockRegister.jsx';
import Wallets from './Wallets.jsx';
import Reports from './Reports.jsx';
import Settings from './Settings.jsx';

function StockAlerts() {
  const alerts = useUI((s) => s.stockAlerts);
  const clear = useUI((s) => s.clearStockAlert);
  const products = useShop((s) => s.products);
  const threshold = useShop((s) => s.settings.lowStockThreshold);
  // also surface items that are already out/low when the panel opens
  const live = products.filter((p) => p.isActive !== false && p.stock <= 0);
  const low = products.filter((p) => p.isActive !== false && p.stock > 0 && p.stock <= threshold);
  if (!alerts.length && !live.length && !low.length) return null;
  return (
    <div className="mb-5 space-y-2" role="status">
      <AnimatePresence>
        {alerts.map((a) => (
          <motion.div key={a.key} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }} className={`flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-sm font-bold ${a.level === 'out' ? 'bg-brick text-white' : 'bg-ochre text-white'}`}>
            <span>{a.level === 'out' ? `🚨 ${a.name} just sold out` : `⚠️ ${a.name} is running low (${a.stock} left)`}</span>
            <button className="text-white/80 hover:text-white" onClick={() => clear(a.key)} aria-label="Dismiss">✕</button>
          </motion.div>
        ))}
      </AnimatePresence>
      {(live.length > 0 || low.length > 0) && (
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          {live.map((p) => <span key={p._id} className="rounded-full bg-brick/15 px-3 py-1 text-brick">Out: {p.name}</span>)}
          {low.map((p) => <span key={p._id} className="rounded-full bg-ochre/15 px-3 py-1 text-ochre">Low: {p.name} ({p.stock})</span>)}
        </div>
      )}
    </div>
  );
}

export default function AdminLayout() {
  const { pending, loadPending, upsert } = useAdmin();
  useEffect(() => { loadPending().catch(() => {}); }, [loadPending]);
  useBus('order:new', upsert);
  useBus('order:updated', upsert);

  const items = [
    { to: '/admin/orders', label: 'Orders', icon: 'bell', badge: pending.length, keywords: 'order taking accept pending' },
    { to: '/admin/billing', label: 'Billing', icon: 'calculator', keywords: 'counter sale bulk calculator' },
    { to: '/admin/stock', label: 'Stock', icon: 'box', keywords: 'stock register products inventory' },
    { to: '/admin/wallets', label: 'Wallets', icon: 'wallet', keywords: 'students dues settle balance' },
    { to: '/admin/reports', label: 'Reports', icon: 'chart', keywords: 'sales export excel pdf csv' },
    { to: '/admin/settings', label: 'Settings', icon: 'sliders', keywords: 'limit store logo sections password' }
  ];

  return (
    <AppShell items={items}>
      <StockAlerts />
      <Routes>
        <Route index element={<Navigate to="orders" replace />} />
        <Route path="orders" element={<OrderTaking />} />
        <Route path="billing" element={<Billing />} />
        <Route path="stock" element={<StockRegister />} />
        <Route path="wallets" element={<Wallets />} />
        <Route path="reports" element={<Reports />} />
        <Route path="settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="orders" replace />} />
      </Routes>
    </AppShell>
  );
}
