import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    // null for amount-only (calculator) bills, which don't touch stock
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    custom: { type: Boolean, default: false },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    billNo: { type: String, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    items: { type: [itemSchema], validate: (v) => v.length > 0 },
    total: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending', index: true },
    source: { type: String, enum: ['online', 'counter'], default: 'online' },
    section: { type: String, required: true, index: true },
    rejectReason: { type: String, default: '' },
    decidedAt: { type: Date },
    // internal lock so two admins can't accept the same order at once
    processing: { type: Boolean, default: false, select: false }
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });

orderSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.processing;
    return ret;
  }
});

export const Order = mongoose.model('Order', orderSchema);
