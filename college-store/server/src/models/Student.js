import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema(
  {
    admissionNo: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    name: { type: String, required: true, trim: true, index: true },
    section: { type: String, required: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    walletBalance: { type: Number, default: 0 },
    dues: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

studentSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  }
});

export const Student = mongoose.model('Student', studentSchema);
