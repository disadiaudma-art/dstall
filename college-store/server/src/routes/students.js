import { Router } from 'express';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { z } from 'zod';
import { Student } from '../models/Student.js';
import { Transaction } from '../models/Transaction.js';
import { AppError, asyncHandler, round2 } from '../lib/errors.js';
import { requireAdmin } from '../middleware/auth.js';
import { getSettings } from '../lib/settings.js';
import { calculateBalanceChanges, createBalanceTransactions } from '../lib/student-balances.js';
import { parseStudentCsv, skipDuplicateStudents } from '../lib/student-import.js';
import { emitStudent } from '../lib/socket.js';

const router = Router();
router.use(requireAdmin);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) =>
    file.originalname.toLowerCase().endsWith('.csv')
      ? cb(null, true)
      : cb(new AppError(400, 'Upload a .csv file', 'BAD_FILE'))
});

// GET /students/search?q=  (admission number or name)
router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 40);
    if (!q) return res.json([]);
    const rx = new RegExp(escapeRegex(q), 'i');
    const students = await Student.find({ $or: [{ admissionNo: rx }, { name: rx }] })
      .sort({ admissionNo: 1 })
      .limit(15);
    res.json(students);
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.section) filter.section = String(req.query.section);
    if (req.query.active === '1') filter.isActive = true;
    res.json(await Student.find(filter).sort({ admissionNo: 1 }).limit(1000));
  })
);

const createSchema = z.object({
  admissionNo: z.string().trim().min(2).max(24),
  name: z.string().trim().min(1).max(80),
  section: z.string().trim().min(1).max(40),
  password: z.string().min(6).max(128),
  walletBalance: z.coerce.number().min(0).max(100000).default(0)
});

async function assertSection(section) {
  const s = await getSettings();
  if (!s.sections.includes(section)) throw new AppError(400, `Unknown section "${section}"`, 'BAD_SECTION');
}

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    await assertSection(body.section);
    const student = await Student.create({
      admissionNo: body.admissionNo,
      name: body.name,
      section: body.section,
      walletBalance: body.walletBalance,
      passwordHash: await bcrypt.hash(body.password, 10)
    });
    res.status(201).json(student);
  })
);

router.post(
  '/import',
  csvUpload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new AppError(400, 'Choose a CSV file to import', 'MISSING_FILE');

    const settings = await getSettings();
    const { candidates, issues } = parseStudentCsv(req.file.buffer, settings.sections);
    const existingAdmissionNumbers = await Student.distinct('admissionNo', {
      admissionNo: { $in: candidates.map(({ student }) => student.admissionNo) }
    });
    const { accepted, issues: duplicateIssues } = skipDuplicateStudents(candidates, existingAdmissionNumbers);
    issues.push(...duplicateIssues);

    const documents = [];
    for (const { student } of accepted) {
      documents.push({
        admissionNo: student.admissionNo,
        name: student.name,
        section: student.section,
        passwordHash: await bcrypt.hash(student.password, 10),
        walletBalance: student.walletBalance,
        dues: student.dues
      });
    }

    const imported = documents.length ? await Student.insertMany(documents) : [];
    const transactions = imported.flatMap((student) => [
      ...(student.walletBalance > 0
        ? [{
            student: student._id,
            type: 'topup',
            target: 'wallet',
            amount: student.walletBalance,
            balanceAfter: student.walletBalance,
            note: 'Opening wallet balance imported from CSV'
          }]
        : []),
      ...(student.dues > 0
        ? [{
            student: student._id,
            type: 'adjust',
            target: 'dues',
            amount: student.dues,
            balanceAfter: student.dues,
            note: 'Opening dues imported from CSV'
          }]
        : [])
    ]);
    if (transactions.length) await Transaction.insertMany(transactions);
    imported.forEach((student) => emitStudent(student._id, 'student:update', student));

    res.status(201).json({ imported: imported.length, skipped: issues.length, issues });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const student = await Student.findById(req.params.id);
    if (!student) throw new AppError(404, 'Student not found', 'NOT_FOUND');
    res.json(student);
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        name: z.string().trim().min(1).max(80).optional(),
        section: z.string().trim().min(1).max(40).optional(),
        isActive: z.boolean().optional()
      })
      .parse(req.body);
    if (body.section) await assertSection(body.section);
    const student = await Student.findByIdAndUpdate(req.params.id, body, { new: true });
    if (!student) throw new AppError(404, 'Student not found', 'NOT_FOUND');
    res.json(student);
  })
);

router.patch(
  '/:id/balances',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        walletBalance: z.coerce.number().finite().min(0).max(100000).optional(),
        dues: z.coerce.number().finite().min(0).max(100000).optional()
      })
      .refine((value) => value.walletBalance !== undefined || value.dues !== undefined, 'Set at least one balance')
      .parse(req.body);

    const current = await Student.findById(req.params.id);
    if (!current) throw new AppError(404, 'Student not found', 'NOT_FOUND');

    const balances = calculateBalanceChanges(current, body);
    if (!balances.walletChange && !balances.duesChange) return res.json({ student: current, transactions: [] });

    const student = await Student.findOneAndUpdate(
      { _id: current._id, walletBalance: current.walletBalance, dues: current.dues },
      { $set: { walletBalance: balances.walletBalance, dues: balances.dues } },
      { new: true, runValidators: true }
    );
    if (!student) throw new AppError(409, 'Balances changed while you were editing. Refresh and try again.', 'BALANCE_CONFLICT');

    const transactions = await Transaction.insertMany(createBalanceTransactions(student, balances));
    emitStudent(student._id, 'student:update', student);
    res.json({ student, transactions });
  })
);

router.post(
  '/:id/reset-password',
  asyncHandler(async (req, res) => {
    const { password } = z.object({ password: z.string().min(6).max(128) }).parse(req.body);
    const student = await Student.findByIdAndUpdate(req.params.id, { passwordHash: await bcrypt.hash(password, 10) }, { new: true });
    if (!student) throw new AppError(404, 'Student not found', 'NOT_FOUND');
    res.json({ ok: true });
  })
);

/**
 * Wallet/dues movements. All use atomic $inc so concurrent edits never lose an update.
 *  topup  -> wallet += amount
 *  deduct -> wallet -= amount (never below zero)
 *  settle -> dues   -= amount (student paid cash at the counter; never below zero)
 */
router.post(
  '/:id/wallet',
  asyncHandler(async (req, res) => {
    const { action, amount, note } = z
      .object({
        action: z.enum(['topup', 'deduct', 'settle']),
        amount: z.coerce.number().positive().max(100000),
        note: z.string().trim().max(120).optional()
      })
      .parse(req.body);
    const amt = round2(amount);

    let student;
    let tx;
    if (action === 'topup') {
      student = await Student.findByIdAndUpdate(req.params.id, { $inc: { walletBalance: amt } }, { new: true });
      tx = { type: 'topup', target: 'wallet', amount: amt, balanceAfter: student?.walletBalance };
    } else if (action === 'deduct') {
      student = await Student.findOneAndUpdate({ _id: req.params.id, walletBalance: { $gte: amt } }, { $inc: { walletBalance: -amt } }, { new: true });
      if (!student) {
        const exists = await Student.findById(req.params.id);
        if (!exists) throw new AppError(404, 'Student not found', 'NOT_FOUND');
        throw new AppError(422, 'Cannot deduct more than the wallet balance', 'INSUFFICIENT_WALLET');
      }
      tx = { type: 'adjust', target: 'wallet', amount: -amt, balanceAfter: student.walletBalance };
    } else {
      student = await Student.findOneAndUpdate({ _id: req.params.id, dues: { $gte: amt } }, { $inc: { dues: -amt } }, { new: true });
      if (!student) {
        const exists = await Student.findById(req.params.id);
        if (!exists) throw new AppError(404, 'Student not found', 'NOT_FOUND');
        throw new AppError(422, 'Cannot settle more than the outstanding dues', 'INSUFFICIENT_DUES');
      }
      tx = { type: 'topup', target: 'dues', amount: -amt, balanceAfter: student.dues };
    }
    if (!student) throw new AppError(404, 'Student not found', 'NOT_FOUND');
    const saved = await Transaction.create({ student: student._id, ...tx, note: note || (action === 'settle' ? 'Dues settled at counter' : '') });
    emitStudent(student._id, 'student:update', student);
    res.status(201).json({ student, transaction: saved });
  })
);

router.get(
  '/:id/transactions',
  asyncHandler(async (req, res) => {
    const list = await Transaction.find({ student: req.params.id }).sort({ createdAt: -1 }).limit(200);
    res.json(list);
  })
);

export default router;
