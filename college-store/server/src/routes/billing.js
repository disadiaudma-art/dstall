import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../middleware/auth.js';
import { asyncHandler } from '../lib/errors.js';
import { createCounterBill } from '../lib/orders.js';
import { itemsSchema } from './orders.js';

const router = Router();

// Counter sale: accepted immediately, subject to the same limit and atomic stock rules.
router.post(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { studentId, items } = z
      .object({ studentId: z.string().regex(/^[a-f0-9]{24}$/i), items: itemsSchema })
      .parse(req.body);
    const { order, student } = await createCounterBill(studentId, items, req.user.username);
    res.status(201).json({ order, student });
  })
);

export default router;
