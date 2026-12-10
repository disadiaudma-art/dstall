import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateBalanceChanges, createBalanceTransactions } from '../src/lib/student-balances.js';

test('computes rounded wallet and dues changes', () => {
  const changes = calculateBalanceChanges(
    { walletBalance: 20, dues: 5 },
    { walletBalance: 35.555, dues: 2 }
  );

  assert.deepEqual(changes, {
    walletBalance: 35.56,
    dues: 2,
    walletChange: 15.56,
    duesChange: -3
  });
});

test('records signed balance adjustments against the correct ledger targets', () => {
  const student = { _id: 'student-1', walletBalance: 35.56, dues: 2 };
  const transactions = createBalanceTransactions(student, {
    walletChange: 15.56,
    duesChange: -3
  });

  assert.deepEqual(transactions.map(({ type, target, amount, balanceAfter }) => ({ type, target, amount, balanceAfter })), [
    { type: 'topup', target: 'wallet', amount: 15.56, balanceAfter: 35.56 },
    { type: 'adjust', target: 'dues', amount: -3, balanceAfter: 2 }
  ]);
});

test('does not create transactions for unchanged balances', () => {
  const student = { _id: 'student-1', walletBalance: 10, dues: 0 };
  const changes = calculateBalanceChanges(student, { walletBalance: 10, dues: 0 });

  assert.deepEqual(createBalanceTransactions(student, changes), []);
});
