const mongoose = require('mongoose');

const DUE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

const vaccinationSchema = new mongoose.Schema(
  {
    pet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pet',
      required: [true, 'Pet is required'],
      index: true,
    },
    vaccine: { type: String, required: [true, 'Vaccine is required'], trim: true },
    administeredAt: { type: Date, required: [true, 'Administered date is required'], index: true },
    nextDueAt: { type: Date, index: true },
    veterinarian: { type: String, trim: true },
    clinic: { type: String, trim: true },
    batchNumber: { type: String, trim: true },
    status: { type: String, enum: ['completed', 'due', 'overdue'], default: 'completed' },
  },
  { timestamps: true }
);

vaccinationSchema.index({ pet: 1, administeredAt: -1 });

vaccinationSchema.pre('validate', function deriveStatus() {
  if (!this.nextDueAt) {
    this.status = 'completed';
    return;
  }

  const dueAt = new Date(this.nextDueAt).getTime();
  // A failed date cast is reported by validation itself; leave the status untouched.
  if (Number.isNaN(dueAt)) return;

  const now = Date.now();
  if (dueAt < now) this.status = 'overdue';
  else if (dueAt <= now + DUE_WINDOW_MS) this.status = 'due';
  else this.status = 'completed';
});

vaccinationSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('Vaccination', vaccinationSchema);
