import assert from 'node:assert/strict';
import test from 'node:test';
import { parseStudentCsv, skipDuplicateStudents } from '../src/lib/student-import.js';

const headers = 'admissionNo,name,section,password,walletBalance,dues';

test('parses quoted CSV values and both opening balances', () => {
  const csv = `${headers}\nADM2001,"Smith, Jane",Sidra,secret12,25.50,10\n`;
  const { candidates, issues } = parseStudentCsv(Buffer.from(csv), ['Sidra']);

  assert.deepEqual(issues, []);
  assert.equal(candidates[0].student.name, 'Smith, Jane');
  assert.equal(candidates[0].student.walletBalance, 25.5);
  assert.equal(candidates[0].student.dues, 10);
});

test('reports invalid sections and malformed student rows without importing them', () => {
  const csv = `${headers}\nADM2001,Jane,Unknown,secret12,0,0\nADM2002,Joe,Sidra,x,0,0\n`;
  const { candidates, issues } = parseStudentCsv(Buffer.from(csv), ['Sidra']);

  assert.equal(candidates.length, 0);
  assert.equal(issues.length, 2);
  assert.match(issues[0].message, /Unknown section/);
});

test('skips admission numbers already present or duplicated in the upload', () => {
  const csv = `${headers}\nADM2001,Jane,Sidra,secret12,0,0\nADM2002,Joe,Sidra,secret12,0,0\nADM2002,Jo,Sidra,secret12,1,1\n`;
  const { candidates } = parseStudentCsv(Buffer.from(csv), ['Sidra']);
  const { accepted, issues } = skipDuplicateStudents(candidates, ['ADM2001']);

  assert.deepEqual(accepted.map(({ student }) => student.admissionNo), ['ADM2002']);
  assert.equal(issues.length, 2);
});

test('rejects unexpected CSV headers', () => {
  assert.throws(
    () => parseStudentCsv(Buffer.from('admissionNo,name\nADM2001,Jane\n'), ['Sidra']),
    { code: 'INVALID_CSV' }
  );
});
