import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    type: { type: String, enum: ['topup', 'purchase', 'adjust'], required: true },
    // wallet = prepaid balance, dues = the outstanding tab
    target: { type: String, enum: ['wallet', 'dues'], default: 'wallet' },
    // signed: + increases the balance/dues, - decreases it
    amount: { type: Number, required: true },
    balanceAfter: { type: Number },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
    note: { type: String, default: '' }
  },
  { timestamps: true }
);

transactionSchema.index({ createdAt: -1 });

transactionSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  }
});

export const Transaction = mongoose.model('Transaction', transactionSchema);
