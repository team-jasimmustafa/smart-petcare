const mongoose = require('mongoose');

const consultationSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    pet: { type: mongoose.Schema.Types.ObjectId, ref: 'Pet', required: [true, 'Pet is required'] },
    vet: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: ['requested', 'scheduled', 'active', 'completed', 'cancelled'],
      default: 'requested',
      index: true,
    },
    reason: { type: String, required: [true, 'Reason is required'], trim: true },
    scheduledAt: Date,
    startedAt: Date,
    completedAt: Date,
    feeCents: { type: Number, required: [true, 'Fee is required'], min: 0 },
    report: String,
  },
  { timestamps: true }
);

consultationSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('Consultation', consultationSchema);
