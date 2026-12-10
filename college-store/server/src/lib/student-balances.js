import { round2 } from './errors.js';

export function calculateBalanceChanges(current, requested) {
  const walletBalance = requested.walletBalance === undefined ? current.walletBalance : round2(requested.walletBalance);
  const dues = requested.dues === undefined ? current.dues : round2(requested.dues);

  return {
    walletBalance,
    dues,
    walletChange: round2(walletBalance - current.walletBalance),
    duesChange: round2(dues - current.dues)
  };
}

export function createBalanceTransactions(student, { walletChange, duesChange }) {
  return [
    ...(walletChange
      ? [{
          student: student._id,
          type: walletChange > 0 ? 'topup' : 'adjust',
          target: 'wallet',
          amount: walletChange,
          balanceAfter: student.walletBalance,
          note: 'Balance set by admin'
        }]
      : []),
    ...(duesChange
      ? [{
          student: student._id,
          type: 'adjust',
          target: 'dues',
          amount: duesChange,
          balanceAfter: student.dues,
          note: 'Balance set by admin'
        }]
      : [])
  ];
}
