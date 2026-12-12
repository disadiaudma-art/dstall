import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { Student } from '../models/Student.js';
import { Order } from '../models/Order.js';
import { Transaction } from '../models/Transaction.js';
import { AppError, round2 } from './errors.js';
import { getSettings } from './settings.js';
import { emitAdmin, emitAll, emitStudent } from './socket.js';

export const LIMIT_MESSAGE = 'Limit exceeded, order not allowed';

const EPS = 0.0001;

function billNo() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `B${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

/** Merge duplicate lines and snapshot name/price from the DB. Prices are never trusted from the client. */
export async function buildLines(rawItems) {
  const merged = new Map();
  for (const it of rawItems) {
    merged.set(it.productId, (merged.get(it.productId) || 0) + it.qty);
  }
  const ids = [...merged.keys()];
  const products = await Product.find({ _id: { $in: ids } });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const lines = [];
  for (const [id, qty] of merged) {
    const p = byId.get(id);
    if (!p || !p.isActive) throw new AppError(400, 'A product in your bill is no longer available', 'PRODUCT_UNAVAILABLE');
    if (p.stock <= 0) throw new AppError(409, `${p.name} is out of stock`, 'OUT_OF_STOCK', { product: id });
    if (p.stock < qty) throw new AppError(409, `Only ${p.stock} of ${p.name} left`, 'INSUFFICIENT_STOCK', { product: id, available: p.stock });
    lines.push({ product: p._id, name: p.name, price: p.price, qty });
  }
  const total = round2(lines.reduce((s, l) => s + l.price * l.qty, 0));
  return { lines, total };
}

/** Pure check used by both the soft pre-check and the final atomic update filter. */
export function limitCheck(student, total, settings) {
  if (settings.paymentMode === 'wallet') {
    return { ok: student.walletBalance + EPS >= total, projected: round2(student.walletBalance - total) };
  }
  const projected = round2(student.dues + total);
  return { ok: projected <= settings.moneyLimit + EPS, projected };
}

function limitError(student, total, settings) {
  return new AppError(422, LIMIT_MESSAGE, 'LIMIT_EXCEEDED', {
    mode: settings.paymentMode,
    limit: settings.moneyLimit,
    dues: student.dues,
    walletBalance: student.walletBalance,
    total,
    projected: settings.paymentMode === 'wallet' ? round2(student.walletBalance - total) : round2(student.dues + total)
  });
}

/** Student places an online order. It stays "pending" until an admin accepts it. */
export async function createOnlineOrder(student, rawItems) {
  const settings = await getSettings();
  if (!settings.storeOpen) throw new AppError(403, 'The store is closed right now', 'STORE_CLOSED');
  if (!student.isActive) throw new AppError(403, 'Your account is deactivated', 'INACTIVE');

  const fresh = await Student.findById(student._id);
  const { lines, total } = await buildLines(rawItems);
  if (total <= 0) throw new AppError(400, 'Your bill is empty', 'EMPTY');

  if (!limitCheck(fresh, total, settings).ok) throw limitError(fresh, total, settings);

  const order = await Order.create({
    billNo: billNo(),
    student: fresh._id,
    items: lines,
    total,
    status: 'pending',
    source: 'online',
    section: fresh.section
  });
  const populated = await order.populate('student', 'admissionNo name section dues walletBalance');
  emitAdmin('order:new', populated);
  return populated;
}

/**
 * The money-and-stock critical section. Runs on accept (online) and on counter billing.
 * 1. Atomically decrement stock per line with {stock: {$gte: qty}}. Two buyers can never take the last item.
 * 2. Atomically charge the student with the limit baked into the filter, so concurrent orders can't both squeeze under it.
 * 3. If anything fails, undo the earlier steps so no half-applied order is left behind.
 */
export async function settleOrder(order, { decidedBy } = {}) {
  const settings = await getSettings();
  const total = order.total;

  const decremented = [];
  const rollbackStock = async () => {
    await Promise.all(decremented.map((l) => Product.updateOne({ _id: l.product }, { $inc: { stock: l.qty } })));
  };

  for (const line of order.items) {
    if (line.custom || !line.product) continue; // amount-only line: no stock to move
    const res = await Product.updateOne(
      { _id: line.product, isActive: true, stock: { $gte: line.qty } },
      { $inc: { stock: -line.qty } }
    );
    if (res.modifiedCount !== 1) {
      await rollbackStock();
      const p = await Product.findById(line.product);
      if (!p || p.stock <= 0) throw new AppError(409, `${line.name} is out of stock`, 'OUT_OF_STOCK', { product: String(line.product) });
      throw new AppError(409, `Only ${p.stock} of ${line.name} left`, 'INSUFFICIENT_STOCK', { product: String(line.product), available: p.stock });
    }
    decremented.push(line);
  }

  let chargeFilter;
  let chargeUpdate;
  if (settings.paymentMode === 'wallet') {
    chargeFilter = { _id: order.student, isActive: true, walletBalance: { $gte: total - EPS } };
    chargeUpdate = { $inc: { walletBalance: -total } };
  } else {
    chargeFilter = { _id: order.student, isActive: true, dues: { $lte: round2(settings.moneyLimit - total) + EPS } };
    chargeUpdate = { $inc: { dues: total } };
  }
  const student = await Student.findOneAndUpdate(chargeFilter, chargeUpdate, { new: true });
  if (!student) {
    await rollbackStock();
    const current = await Student.findById(order.student);
    if (!current || !current.isActive) throw new AppError(403, 'Student account is deactivated', 'INACTIVE');
    throw limitError(current, total, settings);
  }

  try {
    order.status = 'accepted';
    order.decidedAt = new Date();
    await order.save();
    await Transaction.create({
      student: student._id,
      type: 'purchase',
      target: settings.paymentMode === 'wallet' ? 'wallet' : 'dues',
      amount: settings.paymentMode === 'wallet' ? -total : total,
      balanceAfter: settings.paymentMode === 'wallet' ? student.walletBalance : student.dues,
      order: order._id,
      note: `${order.source === 'counter' ? 'Counter' : 'Online'} bill ${order.billNo}${decidedBy ? ` · by ${decidedBy}` : ''}`
    });
  } catch (err) {
    // Bookkeeping failed after money/stock moved: reverse both so state stays consistent.
    await rollbackStock();
    await Student.updateOne(
      { _id: student._id },
      settings.paymentMode === 'wallet' ? { $inc: { walletBalance: total } } : { $inc: { dues: -total } }
    );
    throw err;
  }

  await afterSettle(order, student, settings);
  return { order, student };
}

async function afterSettle(order, student, settings) {
  const products = await Product.find({ _id: { $in: order.items.filter((i) => i.product).map((i) => i.product) } });
  emitAll(
    'stock:update',
    products.map((p) => ({ _id: p._id, stock: p.stock }))
  );
  for (const p of products) {
    if (p.stock <= 0) emitAdmin('stock:alert', { level: 'out', productId: p._id, name: p.name, stock: 0 });
    else if (p.stock <= settings.lowStockThreshold) emitAdmin('stock:alert', { level: 'low', productId: p._id, name: p.name, stock: p.stock });
  }
  const populated = await Order.findById(order._id).populate('student', 'admissionNo name section dues walletBalance');
  emitAdmin('order:updated', populated);
  emitStudent(student._id, 'order:updated', populated);
  emitStudent(student._id, 'student:update', student);
}

/** Admin accepts a pending order. */
export async function acceptOrder(orderId, adminName) {
  const claimed = await Order.findOneAndUpdate(
    { _id: orderId, status: 'pending', processing: { $ne: true } },
    { $set: { processing: true } },
    { new: true }
  ).select('+processing');
  if (!claimed) {
    const exists = await Order.findById(orderId);
    if (!exists) throw new AppError(404, 'Order not found', 'NOT_FOUND');
    throw new AppError(409, `Order is already ${exists.status === 'pending' ? 'being processed' : exists.status}`, 'ALREADY_DECIDED');
  }
  try {
    return await settleOrder(claimed, { decidedBy: adminName });
  } finally {
    await Order.updateOne({ _id: claimed._id }, { $set: { processing: false } });
  }
}

export async function rejectOrder(orderId, reason = '') {
  const order = await Order.findOneAndUpdate(
    { _id: orderId, status: 'pending', processing: { $ne: true } },
    { $set: { status: 'rejected', rejectReason: reason, decidedAt: new Date() } },
    { new: true }
  ).populate('student', 'admissionNo name section dues walletBalance');
  if (!order) throw new AppError(409, 'Order is no longer pending', 'ALREADY_DECIDED');
  emitAdmin('order:updated', order);
  emitStudent(order.student._id, 'order:updated', order);
  return order;
}

/** Counter sale: admin bills a student directly; accepted immediately, same rules as online. */
export async function createCounterBill(studentId, rawItems, adminName, opts = {}) {
  const settings = await getSettings();
  const student = await Student.findById(studentId);
  if (!student) throw new AppError(404, 'Student not found', 'NOT_FOUND');
  if (!student.isActive) throw new AppError(403, 'Student account is deactivated', 'INACTIVE');

  let lines;
  let total;
  if (opts.amount !== undefined) {
    // Calculator bill: a single amount-only line. Counts toward dues/wallet and the limit, but moves no stock.
    total = round2(opts.amount);
    if (!(total > 0) || total > 10000) throw new AppError(400, 'Amount must be between 0 and 10000', 'BAD_AMOUNT');
    lines = [{ product: null, custom: true, name: (opts.note || 'Quick sale').slice(0, 80), price: total, qty: 1 }];
  } else {
    ({ lines, total } = await buildLines(rawItems));
  }
  if (total <= 0) throw new AppError(400, 'Bill is empty', 'EMPTY');
  if (!limitCheck(student, total, settings).ok) throw limitError(student, total, settings);

  const order = await Order.create({
    billNo: billNo(),
    student: student._id,
    items: lines,
    total,
    status: 'pending',
    source: 'counter',
    section: student.section
  });
  try {
    const result = await settleOrder(order, { decidedBy: adminName });
    return result;
  } catch (err) {
    await Order.deleteOne({ _id: order._id });
    throw err;
  }
}

export const isObjectId = (v) => mongoose.isValidObjectId(v);
