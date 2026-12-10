import { io } from 'socket.io-client';
import { SOCKET_ORIGIN } from './api.js';
import { useShop } from '../store/shop.js';
import { useAuth } from '../store/auth.js';
import { useUI } from '../store/ui.js';
import { useCart } from '../store/cart.js';
import { emitter } from './bus.js';

let socket = null;

export function connectSocket() {
  disconnectSocket();
  socket = io(SOCKET_ORIGIN, { withCredentials: true, transports: ['websocket', 'polling'] });

  socket.on('stock:update', (list) => {
    useShop.getState().patchStock(list);
    useCart.getState().reconcile(useShop.getState().products);
  });
  socket.on('products:changed', () => {
    const all = useAuth.getState().role === 'admin';
    useShop.getState().refreshProducts(all).then(() => useCart.getState().reconcile(useShop.getState().products)).catch(() => {});
  });
  socket.on('settings:update', (s) => useShop.getState().setSettings(s));
  socket.on('student:update', (s) => {
    if (useAuth.getState().role === 'student') useAuth.getState().setUser(s);
    emitter.emit('student:update', s);
  });
  socket.on('order:new', (o) => {
    useUI.getState().toast(`New order · ${o.student?.name} · ${o.section}`, 'info');
    emitter.emit('order:new', o);
  });
  socket.on('order:updated', (o) => emitter.emit('order:updated', o));
  socket.on('stock:alert', (a) => {
    useUI.getState().pushStockAlert(a);
    useUI.getState().toast(a.level === 'out' ? `${a.name} is OUT OF STOCK` : `${a.name} is running low (${a.stock} left)`, a.level === 'out' ? 'error' : 'warn');
  });
}

export function disconnectSocket() {
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = null;
}
