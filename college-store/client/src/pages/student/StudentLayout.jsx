import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from '../../components/AppShell.jsx';
import { useBus } from '../../lib/bus.js';
import { useShop } from '../../store/shop.js';
import { useStudent } from '../../store/student.js';
import StudentHome from './StudentHome.jsx';
import StudentOrder from './StudentOrder.jsx';
import StudentBills from './StudentBills.jsx';
import StudentWallet from './StudentWallet.jsx';
import StudentAccount from './StudentAccount.jsx';

const ITEMS = [
  { to: '/student', label: 'Home', icon: 'grid', end: true, keywords: 'dashboard overview' },
  { to: '/student/order', label: 'Order', icon: 'bag', keywords: 'shop products buy' },
  { to: '/student/bills', label: 'Bills', icon: 'receipt', keywords: 'history receipts orders' },
  { to: '/student/wallet', label: 'Wallet', icon: 'wallet', keywords: 'dues balance limit money transactions' },
  { to: '/student/account', label: 'Account', icon: 'user', keywords: 'profile password' }
];

export default function StudentLayout() {
  const load = useStudent((s) => s.load);
  const loading = useShop((s) => s.loading);
  const loadShop = useShop((s) => s.load);

  useEffect(() => { if (loading) loadShop(); }, [loading, loadShop]);
  useEffect(() => { load(); }, [load]);
  useBus('order:updated', load);

  return (
    <AppShell items={ITEMS} accountTo="/student/account">
      <Routes>
        <Route index element={<StudentHome />} />
        <Route path="order" element={<StudentOrder />} />
        <Route path="bills" element={<StudentBills />} />
        <Route path="wallet" element={<StudentWallet />} />
        <Route path="account" element={<StudentAccount />} />
        <Route path="*" element={<Navigate to="/student" replace />} />
      </Routes>
    </AppShell>
  );
}
