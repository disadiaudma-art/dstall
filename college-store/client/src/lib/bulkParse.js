// Parses the typed bulk-billing format, one bill per line:
//   ADM1001 Imili 2, Pudding 1      items (deducts stock)
//   ADM1002 Boost x3                "name xN", "name N" or "N name"
//   ADM1003 25                      a plain amount (no stock change)
// Lines starting with # and blank lines are ignored.
//
// Everything here is a PREVIEW. The server re-checks every rule when you submit.

const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

function findProduct(name, products) {
  const k = key(name);
  if (!k) return { error: 'Missing product name' };
  const exact = products.filter((p) => key(p.name) === k);
  if (exact.length === 1) return { product: exact[0] };
  const starts = products.filter((p) => key(p.name).startsWith(k));
  if (starts.length === 1) return { product: starts[0] };
  const has = products.filter((p) => key(p.name).includes(k));
  if (has.length === 1) return { product: has[0] };
  const many = starts.length > 1 ? starts : has;
  if (many.length > 1) return { error: `"${name}" matches ${many.slice(0, 3).map((p) => p.name).join(', ')}${many.length > 3 ? '…' : ''}` };
  return { error: `Unknown product "${name}"` };
}

function parseItem(part, products) {
  const whole = products.find((p) => key(p.name) === key(part));
  if (whole) return { ...findProduct(part, products), qty: 1 };
  let m = /^(.+?)\s*(?:[x×*]\s*)?(\d+)$/i.exec(part);
  if (m) return { ...findProduct(m[1], products), qty: Number(m[2]) };
  m = /^(\d+)\s*(?:[x×*]\s*)?(.+)$/i.exec(part);
  if (m) return { ...findProduct(m[2], products), qty: Number(m[1]) };
  return { ...findProduct(part, products), qty: 1 };
}

export function parseBulk(text, students, products, settings) {
  const byAdm = new Map(students.map((s) => [s.admissionNo.toUpperCase(), s]));
  const active = products.filter((p) => p.isActive !== false);
  const stockLeft = new Map(active.map((p) => [p._id, p.stock]));
  const pending = new Map(); // running per-student total of valid earlier lines
  const out = [];

  text.split(/\r?\n/).forEach((raw, idx) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const row = { line: idx + 1, raw: line, student: null, items: [], amount: null, total: 0, error: '' };
    out.push(row);

    const sp = line.search(/\s/);
    const adm = (sp === -1 ? line : line.slice(0, sp)).toUpperCase();
    const rest = sp === -1 ? '' : line.slice(sp).trim();

    const student = byAdm.get(adm);
    if (!student) return void (row.error = `Unknown admission number ${adm}`);
    row.student = student;
    if (!student.isActive) return void (row.error = 'Student is deactivated');
    if (!rest) return void (row.error = 'Add items or an amount');

    const amt = /^₹?\s*(\d+(?:\.\d{1,2})?)$/.exec(rest);
    if (amt) {
      row.amount = Number(amt[1]);
      row.total = row.amount;
      if (!(row.amount > 0) || row.amount > 10000) return void (row.error = 'Amount must be between 0 and 10000');
    } else {
      const merged = new Map();
      for (const part of rest.split(/[,;]+/).map((p) => p.trim()).filter(Boolean)) {
        const r = parseItem(part, active);
        if (r.error) return void (row.error = r.error);
        if (!Number.isInteger(r.qty) || r.qty < 1 || r.qty > 50) return void (row.error = `Quantity for ${r.product.name} must be 1 to 50`);
        merged.set(r.product._id, { product: r.product, qty: (merged.get(r.product._id)?.qty || 0) + r.qty });
      }
      row.items = [...merged.values()];
      for (const { product, qty } of row.items) {
        const left = stockLeft.get(product._id) ?? 0;
        if (left <= 0) return void (row.error = `${product.name} is out of stock`);
        if (qty > left) return void (row.error = `Only ${left} of ${product.name} left`);
      }
      row.total = Math.round(row.items.reduce((s, i) => s + i.product.price * i.qty, 0) * 100) / 100;
    }

    // limit preview, including earlier valid lines for the same student
    const already = pending.get(student._id) || 0;
    const overLimit =
      settings.paymentMode === 'wallet'
        ? student.walletBalance - already + 0.0001 < row.total
        : student.dues + already + row.total > settings.moneyLimit + 0.0001;
    if (overLimit) return void (row.error = 'Limit exceeded, order not allowed');

    pending.set(student._id, already + row.total);
    row.items.forEach(({ product, qty }) => stockLeft.set(product._id, stockLeft.get(product._id) - qty));
  });
  return out;
}
