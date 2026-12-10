import { Server } from 'socket.io';
import { parse } from 'cookie';
import { env } from '../config/env.js';
import { COOKIE_NAME, resolveUser } from '../middleware/auth.js';

let io = null;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.clientOrigins, credentials: true }
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parse(socket.handshake.headers.cookie || '');
      const user = await resolveUser(cookies[COOKIE_NAME]);
      // Guests may connect (to see live stock) but join no private room.
      socket.data.role = user?.role || 'guest';
      socket.data.userId = user ? String(user.doc._id) : null;
      next();
    } catch (err) {
      next(err);
    }
  });

  io.on('connection', (socket) => {
    if (socket.data.role === 'admin') socket.join('admin');
    if (socket.data.role === 'student') socket.join(`student:${socket.data.userId}`);
  });

  return io;
}

export const emitAll = (event, payload) => io?.emit(event, payload);
export const emitAdmin = (event, payload) => io?.to('admin').emit(event, payload);
export const emitStudent = (studentId, event, payload) => io?.to(`student:${studentId}`).emit(event, payload);
