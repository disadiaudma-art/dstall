import { parse } from 'csv-parse/sync';
import { z } from 'zod';
import { AppError, round2 } from './errors.js';

const csvColumns = ['admissionno', 'name', 'section', 'password', 'walletbalance', 'dues'];
const importRowSchema = z.object({
  admissionNo: z.string().trim().min(2).max(24),
  name: z.string().trim().min(1).max(80),
  section: z.string().trim().min(1).max(40),
  password: z.string().min(6).max(128),
  walletBalance: z.coerce.number().finite().min(0).max(100000).transform(round2),
  dues: z.coerce.number().finite().min(0).max(100000).transform(round2)
});

export function parseStudentCsv(buffer, sections) {
  let rows;
  try {
    rows = parse(buffer, { bom: true, skip_empty_lines: true, relax_column_count: false });
  } catch (err) {
    throw new AppError(400, `Invalid CSV: ${err.message}`, 'INVALID_CSV');
  }

  if (rows.length < 2) throw new AppError(400, 'CSV must include a header row and at least one student', 'EMPTY_CSV');
  if (rows.length - 1 > 500) throw new AppError(400, 'A CSV import can contain at most 500 students', 'CSV_TOO_LARGE');

  const headers = rows[0].map((header) => String(header).trim().toLowerCase());
  if (new Set(headers).size !== headers.length) throw new AppError(400, 'CSV column names must be unique', 'INVALID_CSV');
  if (csvColumns.some((column) => !headers.includes(column)) || headers.some((column) => !csvColumns.includes(column))) {
    throw new AppError(400, 'CSV headers must be admissionNo,name,section,password,walletBalance,dues', 'INVALID_CSV');
  }

  const columnIndex = Object.fromEntries(headers.map((header, index) => [header, index]));
  const issues = [];
  const candidates = [];
  rows.slice(1).forEach((cells, index) => {
    if (cells.every((cell) => String(cell).trim() === '')) return;
    const row = index + 2;
    const result = importRowSchema.safeParse({
      admissionNo: cells[columnIndex.admissionno],
      name: cells[columnIndex.name],
      section: cells[columnIndex.section],
      password: cells[columnIndex.password],
      walletBalance: String(cells[columnIndex.walletbalance] ?? '').trim() || 0,
      dues: String(cells[columnIndex.dues] ?? '').trim() || 0
    });
    if (!result.success) {
      issues.push({ row, message: result.error.issues[0].message });
      return;
    }

    const student = result.data;
    student.admissionNo = student.admissionNo.toUpperCase();
    if (!sections.includes(student.section)) {
      issues.push({ row, message: `Unknown section "${student.section}"` });
      return;
    }
    candidates.push({ row, student });
  });

  return { candidates, issues };
}

export function skipDuplicateStudents(candidates, existingAdmissionNumbers) {
  const existing = new Set(existingAdmissionNumbers);
  const seen = new Set();
  const accepted = [];
  const issues = [];

  for (const candidate of candidates) {
    const { student, row } = candidate;
    if (existing.has(student.admissionNo) || seen.has(student.admissionNo)) {
      issues.push({ row, message: `Admission number ${student.admissionNo} already exists; row skipped` });
      continue;
    }
    seen.add(student.admissionNo);
    accepted.push(candidate);
  }

  return { accepted, issues };
}
