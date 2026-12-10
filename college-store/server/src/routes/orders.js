import { Router } from 'express';
import { z } from 'zod';
import { Order } from '../models/Order.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { requireAdmin, requireAuth, requireStudent } from '../middleware/auth.js';
import { acceptOrder, createOnlineOrder, rejectOrder } from '../lib/orders.js';
import { getSettings } from '../lib/settings.js';

const router = Router();

export const itemsSchema = z
  .array(
    z.object({
      productId: z.string().regex(/^[a-f0-9]{24}$/i, 'bad product id'),
      qty: z.coerce.number().int().min(1).max(50)
    })
  )
  .min(1, 'Add at least one item')
  .max(40);

const STUDENT_FIELDS = 'admissionNo name section dues walletBalance isActive';

// Student places an order
router.post(
  '/',
  requireStudent,
  asyncHandler(async (req, res) => {
    const { items } = z.object({ items: itemsSchema }).parse(req.body);
    const order = await createOnlineOrder(req.user, items);
    res.status(201).json(order);
  })
);

// Student's own full history
router.get(
  '/mine',
  requireStudent,
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ student: req.user._id }).sort({ createdAt: -1 }).limit(300);
    const settings = await getSettings();
    const accepted = orders.filter((o) => o.status === 'accepted');
    res.json({
      orders,
      totals: {
        spent: Math.round(accepted.reduce((s, o) => s + o.total, 0) * 100) / 100,
        pending: orders.filter((o) => o.status === 'pending').length,
        dues: req.user.dues,
        walletBalance: req.user.walletBalance,
        limit: settings.moneyLimit
      }
    });
  })
);

// Admin: list orders (default pending), optional filters
router.get(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const q = z
      .object({
        status: z.enum(['pending', 'accepted', 'rejected']).optional(),
        section: z.string().trim().max(40).optional(),
        source: z.enum(['online', 'counter']).optional(),
        limit: z.coerce.number().int().min(1).max(500).default(200)
      })
      .parse(req.query);
    const filter = {};
    if (q.status) filter.status = q.status;
    if (q.section) filter.section = q.section;
    if (q.source) filter.source = q.source;
    const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(q.limit).populate('student', STUDENT_FIELDS);
    res.json(orders);
  })
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id).populate('student', STUDENT_FIELDS);
    if (!order) throw new AppError(404, 'Order not found', 'NOT_FOUND');
    if (req.role === 'student' && String(order.student._id) !== String(req.user._id)) {
      throw new AppError(403, 'Not your order', 'FORBIDDEN');
    }
    res.json(order);
  })
);

router.patch(
  '/:id/accept',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { order, student } = await acceptOrder(req.params.id, req.user.username);
    res.json({ order, student });
  })
);

router.patch(
  '/:id/reject',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { reason } = z.object({ reason: z.string().trim().max(200).optional() }).parse(req.body ?? {});
    const order = await rejectOrder(req.params.id, reason || '');
    res.json(order);
  })
);

export default router;
