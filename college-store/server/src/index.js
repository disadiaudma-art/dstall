import express from 'express';
import http from 'node:http';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initSocket } from './lib/socket.js';
import { errorHandler, notFound } from './lib/errors.js';
import authRoutes from './routes/auth.js';
import productRoutes, { UPLOAD_DIR } from './routes/products.js';
import orderRoutes from './routes/orders.js';
import studentRoutes from './routes/students.js';
import billingRoutes from './routes/billing.js';
import settingsRoutes from './routes/settings.js';
import reportRoutes from './routes/reports.js';

const app = express();
app.set('trust proxy', 1); // Render/Vercel sit behind a proxy; needed for correct rate-limit IPs and secure cookies

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin(origin, cb) {
      // allow same-origin / curl (no Origin header) and configured client origins
      if (!origin || env.clientOrigins.includes(origin)) return cb(null, true);
      cb(new Error('Origin not allowed by CORS'));
    },
    credentials: true
  })
);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));
app.get('/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/reports', reportRoutes);

app.use(notFound);
app.use(errorHandler);

const server = http.createServer(app);
initSocket(server);

connectDB()
  .then(() => server.listen(env.port, () => console.log(`[server] http://localhost:${env.port}  (origins: ${env.clientOrigins.join(', ')})`)))
  .catch((err) => {
    console.error('[server] failed to start:', err.message);
    process.exit(1);
  });
