import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { createCounterBill } from '../lib/orders.js';
import { Student } from '../models/Student.js';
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

const bulkBill = z
  .object({
    studentId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
    admissionNo: z.string().trim().min(1).max(24).optional(),
    items: itemsSchema.optional(), // item bill: deducts stock
    amount: z.coerce.number().positive().max(10000).optional(), // calculator bill: amount only
    note: z.string().trim().max(120).optional()
  })
  .refine((b) => b.studentId || b.admissionNo, { message: 'studentId or admissionNo is required' })
  .refine((b) => Boolean(b.items) !== (b.amount !== undefined), { message: 'Provide either items or amount, not both' });

/**
 * Bulk billing: many counter bills in one request (max 100).
 * Bills run one at a time, in order, each through the same atomic stock/limit path as a single bill,
 * so one failure (over limit, out of stock) never blocks or rolls back the others.
 */
router.post(
  '/bulk',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { bills } = z.object({ bills: z.array(bulkBill).min(1).max(100) }).parse(req.body);
    const results = [];
    for (let index = 0; index < bills.length; index++) {
      const b = bills[index];
      try {
        let studentId = b.studentId;
        if (!studentId) {
          const s = await Student.findOne({ admissionNo: b.admissionNo.toUpperCase() }).select('_id');
          if (!s) throw new AppError(404, `No student with admission number ${b.admissionNo}`, 'NOT_FOUND');
          studentId = s._id;
        }
        const { order, student } = await createCounterBill(
          studentId,
          b.items,
          req.user.username,
          b.amount !== undefined ? { amount: b.amount, note: b.note } : {}
        );
        results.push({ index, ok: true, order, student });
      } catch (err) {
        if (!(err instanceof AppError)) throw err; // real server faults surface as 500, not as a per-line message
        results.push({ index, ok: false, error: { code: err.code, message: err.message, details: err.details } });
      }
    }
    const ok = results.filter((r) => r.ok);
    res.status(207).json({
      results,
      summary: {
        ok: ok.length,
        failed: results.length - ok.length,
        total: Math.round(ok.reduce((s, r) => s + r.order.total, 0) * 100) / 100
      }
    });
  })
);

export default router;
