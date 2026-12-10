import { Router } from 'express';
import { z } from 'zod';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import mongoose from 'mongoose';
import { Order } from '../models/Order.js';
import { Student } from '../models/Student.js';
import { asyncHandler } from '../lib/errors.js';
import { requireAdmin } from '../middleware/auth.js';
import { getSettings } from '../lib/settings.js';

const router = Router();
router.use(requireAdmin);

const querySchema = z.object({
  section: z.string().trim().max(40).optional(),
  student: z.string().trim().max(64).optional(), // student id OR admission number
  from: z.string().optional(),
  to: z.string().optional(),
  status: z.enum(['pending', 'accepted', 'rejected']).default('accepted'),
  format: z.enum(['xlsx', 'csv', 'pdf']).optional()
});

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

async function buildReport(raw) {
  const q = querySchema.parse(raw);
  const filter = { status: q.status };
  if (q.section) filter.section = q.section;
  if (q.student) {
    if (mongoose.isValidObjectId(q.student)) filter.student = q.student;
    else {
      const s = await Student.findOne({ admissionNo: q.student.toUpperCase() });
      filter.student = s ? s._id : new mongoose.Types.ObjectId();
    }
  }
  if (q.from || q.to) {
    filter.createdAt = {};
    if (q.from) filter.createdAt.$gte = new Date(`${q.from}T00:00:00.000+05:30`);
    if (q.to) filter.createdAt.$lte = new Date(`${q.to}T23:59:59.999+05:30`);
  }

  const orders = await Order.find(filter).sort({ createdAt: -1 }).populate('student', 'admissionNo name section dues walletBalance').limit(5000);

  const byStudent = new Map();
  for (const o of orders) {
    if (!o.student) continue;
    const key = String(o.student._id);
    const row = byStudent.get(key) || {
      admissionNo: o.student.admissionNo,
      name: o.student.name,
      section: o.student.section,
      bills: 0,
      items: 0,
      total: 0,
      dues: o.student.dues,
      walletBalance: o.student.walletBalance
    };
    row.bills += 1;
    row.items += o.items.reduce((s, i) => s + i.qty, 0);
    row.total = round2(row.total + o.total);
    byStudent.set(key, row);
  }
  const students = [...byStudent.values()].sort((a, b) => b.total - a.total);
  const grandTotal = round2(students.reduce((s, r) => s + r.total, 0));
  return { filters: q, orders, students, grandTotal };
}

router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const { filters, orders, students, grandTotal } = await buildReport(req.query);
    res.json({ filters, students, orders, grandTotal, billCount: orders.length });
  })
);

const fmtDate = (d) =>
  new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// Spreadsheet formula injection guard: a cell starting with = + - @ is prefixed with an apostrophe.
const safeCell = (v) => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
const csvCell = (v) => {
  const s = String(safeCell(v) ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const itemsText = (o) => o.items.map((i) => `${i.name} x${i.qty}`).join('; ');

router.get(
  '/export',
  asyncHandler(async (req, res) => {
    const { filters, orders, students, grandTotal } = await buildReport(req.query);
    const settings = await getSettings();
    const format = filters.format || 'xlsx';
    const stamp = new Date().toISOString().slice(0, 10);
    const base = `${settings.storeName.replace(/[^A-Za-z0-9]+/g, '_')}_report_${stamp}`;

    if (format === 'csv') {
      const rows = [['Bill No', 'Date', 'Admission No', 'Student', 'Section', 'Source', 'Status', 'Items', 'Total']];
      for (const o of orders) {
        rows.push([o.billNo, fmtDate(o.createdAt), o.student?.admissionNo, o.student?.name, o.section, o.source, o.status, itemsText(o), o.total]);
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${base}.csv"`);
      return res.send('﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n'));
    }

    if (format === 'xlsx') {
      const wb = new ExcelJS.Workbook();
      wb.creator = settings.storeName;
      const sum = wb.addWorksheet('Student totals');
      sum.columns = [
        { header: 'Admission No', key: 'admissionNo', width: 16 },
        { header: 'Name', key: 'name', width: 26 },
        { header: 'Section', key: 'section', width: 14 },
        { header: 'Bills', key: 'bills', width: 8 },
        { header: 'Items', key: 'items', width: 8 },
        { header: `Total (${settings.currencySymbol})`, key: 'total', width: 14 },
        { header: 'Dues', key: 'dues', width: 12 },
        { header: 'Wallet', key: 'walletBalance', width: 12 }
      ];
      students.forEach((r) => sum.addRow({ ...r, admissionNo: safeCell(r.admissionNo), name: safeCell(r.name) }));
      sum.addRow({ name: 'GRAND TOTAL', total: grandTotal }).font = { bold: true };

      const bills = wb.addWorksheet('Bills');
      bills.columns = [
        { header: 'Bill No', key: 'billNo', width: 18 },
        { header: 'Date', key: 'date', width: 22 },
        { header: 'Admission No', key: 'adm', width: 16 },
        { header: 'Student', key: 'name', width: 24 },
        { header: 'Section', key: 'section', width: 12 },
        { header: 'Source', key: 'source', width: 10 },
        { header: 'Status', key: 'status', width: 10 },
        { header: 'Items', key: 'items', width: 60 },
        { header: `Total (${settings.currencySymbol})`, key: 'total', width: 14 }
      ];
      orders.forEach((o) =>
        bills.addRow({ billNo: o.billNo, date: fmtDate(o.createdAt), adm: safeCell(o.student?.admissionNo), name: safeCell(o.student?.name), section: o.section, source: o.source, status: o.status, items: safeCell(itemsText(o)), total: o.total })
      );
      [sum, bills].forEach((ws) => {
        ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2D3A3A' } };
        ws.views = [{ state: 'frozen', ySplit: 1 }];
      });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${base}.xlsx"`);
      await wb.xlsx.write(res);
      return res.end();
    }

    // PDF
    // PDFKit's built-in fonts have no ₹ glyph, so the PDF uses "Rs." for reliability.
    const money = (n) => `Rs. ${Number.isInteger(n) ? n : n.toFixed(2)}`;
    const doc = new PDFDocument({ size: 'A4', margin: 36 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${base}.pdf"`);
    doc.pipe(res);

    doc.fontSize(18).text(`${settings.storeName} — Sales report`, { align: 'left' });
    doc.fontSize(9).fillColor('#555').text(
      `Generated ${fmtDate(new Date())}   |   Status: ${filters.status}${filters.section ? `   |   Section: ${filters.section}` : ''}${filters.from ? `   |   From: ${filters.from}` : ''}${filters.to ? `   |   To: ${filters.to}` : ''}`
    );
    doc.moveDown(0.5).fillColor('#000').fontSize(11).text(`${orders.length} bills  ·  Grand total ${money(grandTotal)}`);
    doc.moveDown();

    const cols = [
      { t: 'Adm No', w: 70 },
      { t: 'Name', w: 160 },
      { t: 'Section', w: 80 },
      { t: 'Bills', w: 45, r: true },
      { t: 'Total', w: 80, r: true }
    ];
    const drawRow = (vals, bold = false) => {
      if (doc.y > 770) doc.addPage();
      const y = doc.y;
      let x = 36;
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
      vals.forEach((v, i) => {
        doc.text(String(v), x, y, { width: cols[i].w - 4, align: cols[i].r ? 'right' : 'left', lineBreak: false, ellipsis: true });
        x += cols[i].w;
      });
      doc.y = y + 15;
      doc.x = 36;
    };
    doc.fontSize(12).font('Helvetica-Bold').text('Student totals');
    doc.moveDown(0.3);
    drawRow(cols.map((c) => c.t), true);
    students.forEach((r) => drawRow([r.admissionNo, r.name, r.section, r.bills, money(r.total)]));

    doc.addPage().fontSize(12).font('Helvetica-Bold').text('Bills');
    doc.moveDown(0.3);
    orders.slice(0, 600).forEach((o) => {
      if (doc.y > 740) doc.addPage();
      doc.font('Helvetica-Bold').fontSize(9).text(`${o.billNo}  ·  ${fmtDate(o.createdAt)}  ·  ${o.student?.admissionNo || ''} ${o.student?.name || ''}  ·  ${o.section}  ·  ${money(o.total)}`, 36, doc.y, { width: 520 });
      doc.font('Helvetica').fontSize(8.5).fillColor('#444').text(itemsText(o), { width: 520 }).fillColor('#000');
      doc.moveDown(0.4);
    });
    doc.end();
  })
);

export default router;
