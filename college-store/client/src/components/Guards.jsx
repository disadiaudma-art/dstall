import { Navigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../store/auth.js';
import { Skeleton } from './ui.jsx';
import { useReducedMotion } from '../lib/motion.js';

export function ProtectedRoute({ role, children }) {
  const { role: current, ready } = useAuth();
  const loc = useLocation();
  if (!ready) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-6">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!current) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (current !== role) return <Navigate to={current === 'admin' ? '/admin' : '/student'} replace />;
  return children;
}

/** Page transition: a coral curtain wipes while content fades up. Plain fade when motion is reduced. */
export function PageTransition({ children }) {
  const reduced = useReducedMotion();
  if (reduced) return <>{children}</>;
  return (
    <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}
