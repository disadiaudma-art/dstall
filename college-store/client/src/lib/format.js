export const money = (n, sym = '₹') => {
  const v = Math.round((Number(n) + Number.EPSILON) * 100) / 100 || 0;
  return `${sym}${Number.isInteger(v) ? v : v.toFixed(2)}`;
};

export const fmtDate = (d) =>
  new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export const fmtDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export const LIMIT_MESSAGE = 'Limit exceeded, order not allowed';

/** Same rule the server applies. The server is the authority; this only drives UI hints. */
export function overLimit(student, total, settings) {
  if (!student || !settings) return false;
  if (settings.paymentMode === 'wallet') return student.walletBalance + 0.0001 < total;
  return student.dues + total > settings.moneyLimit + 0.0001;
}

export const stockState = (p, threshold = 5) => (p.stock <= 0 ? 'out' : p.stock <= threshold ? 'low' : 'ok');
