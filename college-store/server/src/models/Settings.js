import mongoose from 'mongoose';

export const DEFAULT_SECTIONS = ['Sidra', 'Usra', 'Wafd', 'Widad', 'Ithihad', 'Ifada'];

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    moneyLimit: { type: Number, default: 150, min: 0 },
    lowStockThreshold: { type: Number, default: 5, min: 0 },
    storeName: { type: String, default: 'D STALL' },
    logoUrl: { type: String, default: '' },
    currencySymbol: { type: String, default: '₹' },
    sections: { type: [String], default: DEFAULT_SECTIONS },
    storeOpen: { type: Boolean, default: true },
    // "dues": purchases build up dues (limit applies to dues). "wallet": purchases draw down prepaid wallet.
    paymentMode: { type: String, enum: ['dues', 'wallet'], default: 'dues' }
  },
  { timestamps: true }
);

settingsSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    delete ret.key;
    return ret;
  }
});

export const Settings = mongoose.model('Settings', settingsSchema);
