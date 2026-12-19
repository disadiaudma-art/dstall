import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useAuth } from './store/auth.js';
import { useShop } from './store/shop.js';
import { connectSocket, disconnectSocket } from './lib/socket.js';
import { LimitAlert, Toasts } from './components/overlays.jsx';
import { BillDock } from './components/BillPanel.jsx';
import { PageTransition, ProtectedRoute } from './components/Guards.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import StudentLayout from './pages/student/StudentLayout.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';

function NotFound() {
  return (
    <div className="grid min-h-[100svh] place-items-center p-6 text-center">
      <div>
        <p className="kicker">404</p>
        <h1 className="h-display mt-2 text-5xl">This aisle is closed.</h1>
        <Link to="/" className="btn btn-ink mt-6">Back to the store</Link>
      </div>
    </div>
  );
}

export default function App() {
  const init = useAuth((s) => s.init);
  const ready = useAuth((s) => s.ready);
  const role = useAuth((s) => s.role);
  const loadShop = useShop((s) => s.load);
  const location = useLocation();

  useEffect(() => {
    init();
    loadShop();
  }, [init, loadShop]);

  // (Re)connect the socket once we know who the user is, so it joins the right private room.
  useEffect(() => {
    if (!ready) return;
    connectSocket();
    return disconnectSocket;
  }, [ready]);

  useEffect(() => {
    // admins see inactive products too
    if (ready && role === 'admin') useShop.getState().refreshProducts(true).catch(() => {});
  }, [ready, role]);

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={location.pathname.startsWith('/admin') ? '/admin' : location.pathname.startsWith('/student') ? '/student' : location.pathname}>
          <Route path="/" element={<PageTransition><Home /></PageTransition>} />
          <Route path="/login" element={<PageTransition><Login /></PageTransition>} />
          <Route path="/student/*" element={<ProtectedRoute role="student"><PageTransition><StudentLayout /></PageTransition></ProtectedRoute>} />
          <Route path="/admin/*" element={<ProtectedRoute role="admin"><PageTransition><AdminLayout /></PageTransition></ProtectedRoute>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AnimatePresence>
      <BillDock />
      <LimitAlert />
      <Toasts />
    </>
  );
}
