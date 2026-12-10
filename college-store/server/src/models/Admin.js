import mongoose from 'mongoose';

const adminSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, default: 'Store Admin' },
    passwordHash: { type: String, required: true, select: false }
  },
  { timestamps: true }
);

export const Admin = mongoose.model('Admin', adminSchema);
