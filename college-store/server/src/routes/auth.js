import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { Student } from '../models/Student.js';
import { Admin } from '../models/Admin.js';
import { Transaction } from '../models/Transaction.js';
import { AppError, asyncHandler } from '../lib/errors.js';
import { clearAuthCookie, requireAuth, setAuthCookie, signToken } from '../middleware/auth.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { code: 'RATE_LIMIT', message: 'Too many login attempts. Try again in a few minutes.' }
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128)
});

// Dummy hash so unknown users cost the same time as wrong passwords.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const { identifier, password } = loginSchema.parse(req.body);

    const student = await Student.findOne({ admissionNo: identifier.toUpperCase() }).select('+passwordHash');
    if (student) {
      const ok = await bcrypt.compare(password, student.passwordHash);
      if (!ok) throw new AppError(401, 'Wrong admission number or password', 'BAD_CREDENTIALS');
      if (!student.isActive) throw new AppError(403, 'Your account is deactivated. Please contact the stall admin.', 'INACTIVE');
      setAuthCookie(res, signToken(student, 'student'));
      return res.json({ role: 'student', user: student });
    }

    const admin = await Admin.findOne({ username: identifier.toLowerCase() }).select('+passwordHash');
    if (admin) {
      const ok = await bcrypt.compare(password, admin.passwordHash);
      if (!ok) throw new AppError(401, 'Wrong admission number or password', 'BAD_CREDENTIALS');
      setAuthCookie(res, signToken(admin, 'admin'));
      return res.json({ role: 'admin', user: { _id: admin._id, username: admin.username, name: admin.name } });
    }

    await bcrypt.compare(password, DUMMY_HASH);
    throw new AppError(401, 'Wrong admission number or password', 'BAD_CREDENTIALS');
  })
);

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.role === 'admin') {
      return res.json({ role: 'admin', user: { _id: req.user._id, username: req.user.username, name: req.user.name } });
    }
    res.json({ role: 'student', user: req.user });
  })
);

router.get(
  '/transactions',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.role !== 'student') throw new AppError(403, 'Students only', 'FORBIDDEN');
    const list = await Transaction.find({ student: req.user._id }).sort({ createdAt: -1 }).limit(200).lean();
    res.json({ transactions: list });
  })
);

router.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { current, next } = z
      .object({ current: z.string().min(1), next: z.string().min(6).max(128) })
      .parse(req.body);
    const Model = req.role === 'admin' ? Admin : Student;
    const doc = await Model.findById(req.user._id).select('+passwordHash');
    if (!(await bcrypt.compare(current, doc.passwordHash))) throw new AppError(401, 'Current password is wrong', 'BAD_CREDENTIALS');
    doc.passwordHash = await bcrypt.hash(next, 10);
    await doc.save();
    res.json({ ok: true });
  })
);

export default router;
