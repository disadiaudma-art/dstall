import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../store/auth.js';
import { useShop } from '../store/shop.js';
import { useCart } from '../store/cart.js';
import { connectSocket } from '../lib/socket.js';
import { imgSrc } from '../lib/api.js';
import { useReducedMotion } from '../lib/motion.js';

/** Front page: the logo, the name, and two buttons. Nothing else. */
export default function Home() {
  const { role, logout } = useAuth();
  const { storeName, logoUrl } = useShop((s) => s.settings);
  const clearCart = useCart((s) => s.clear);
  const navigate = useNavigate();
  const reduced = useReducedMotion();

  useEffect(() => {
    document.title = `${storeName} · College Store`;
  }, [storeName]);

  // Guests are sent to login when they press Order; students go straight to ordering.
  const onOrder = () => {
    if (role === 'student') return navigate('/student');
    if (role === 'admin') return navigate('/admin/billing');
    navigate('/login', { state: { from: '/student', reason: 'order' } });
  };

  const onLogout = async () => {
    await logout();
    clearCart();
    connectSocket(); // reconnect as a guest
  };

  const rise = (delay) => (reduced ? {} : { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { delay, duration: 0.7, ease: [0.22, 1, 0.36, 1] } });

  return (
    <main className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 py-10">
      {/* soft colour wash that echoes the logo: red and yellow */}
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-[#e8212a]/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-32 h-[30rem] w-[30rem] rounded-full bg-[#ffd21f]/30 blur-3xl" />

      <motion.img
        src={logoUrl ? imgSrc(logoUrl) : '/logo.png'}
        alt={`${storeName} logo`}
        width="640"
        height="640"
        draggable="false"
        className="relative h-auto w-[min(62vw,280px)] drop-shadow-[0_18px_28px_rgba(180,20,25,0.28)] sm:w-[300px]"
        initial={reduced ? false : { opacity: 0, scale: 0.8, rotate: -4 }}
        animate={reduced ? undefined : { opacity: 1, scale: 1, rotate: 0, y: [0, -8, 0] }}
        transition={reduced ? undefined : { opacity: { duration: 0.6 }, scale: { type: 'spring', stiffness: 160, damping: 14 }, rotate: { duration: 0.6 }, y: { delay: 0.9, duration: 4, repeat: Infinity, ease: 'easeInOut' } }}
      />

      <motion.h1 {...rise(0.25)} className="relative mt-6 font-display text-5xl font-black tracking-tight text-[#b3141c] sm:text-6xl">
        D STALL
      </motion.h1>

      <motion.div {...rise(0.4)} className="relative mt-9 flex w-full max-w-sm flex-col gap-3 sm:max-w-md sm:flex-row">
        <button onClick={onOrder} className="btn flex-1 !bg-[#e8212a] !py-4 text-lg !text-white shadow-lift hover:!bg-[#c4141c]">
          Order
        </button>
        {role ? (
          <button onClick={onLogout} className="btn btn-ghost flex-1 !py-4 text-lg">
            Log out
          </button>
        ) : (
          <Link to="/login" className="btn btn-ink flex-1 !py-4 text-lg">
            Student login
          </Link>
        )}
      </motion.div>
    </main>
  );
}
