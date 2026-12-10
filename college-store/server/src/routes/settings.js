import { Router } from 'express';
import { z } from 'zod';
import { Settings } from '../models/Settings.js';
import { asyncHandler } from '../lib/errors.js';
import { requireAdmin } from '../middleware/auth.js';
import { getSettings } from '../lib/settings.js';
import { emitAll } from '../lib/socket.js';

const router = Router();

// Public: the client needs store name, currency, open/closed and the sections list before login.
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const s = await getSettings();
    res.json(s);
  })
);

const settingsSchema = z.object({
  moneyLimit: z.coerce.number().min(0).max(1000000),
  lowStockThreshold: z.coerce.number().int().min(0).max(100000),
  storeName: z.string().trim().min(1).max(60),
  logoUrl: z.string().trim().max(2000).refine((u) => !u || /^https?:\/\//i.test(u) || u.startsWith('/uploads/') || u.startsWith('data:image/'), 'Logo must be an http(s) URL').optional(),
  currencySymbol: z.string().trim().min(1).max(4),
  sections: z.array(z.string().trim().min(1).max(40)).min(1).max(20).refine((a) => new Set(a.map((x) => x.toLowerCase())).size === a.length, 'Section names must be unique'),
  storeOpen: z.boolean(),
  paymentMode: z.enum(['dues', 'wallet'])
});

router.put(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = settingsSchema.partial().parse(req.body);
    await getSettings();
    const s = await Settings.findOneAndUpdate({ key: 'main' }, { $set: body }, { new: true, runValidators: true });
    emitAll('settings:update', s);
    res.json(s);
  })
);

export default router;
