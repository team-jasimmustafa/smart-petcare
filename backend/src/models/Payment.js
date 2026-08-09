const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    consultation: { type: mongoose.Schema.Types.ObjectId, ref: 'Consultation' },
    amountCents: { type: Number, required: [true, 'Amount is required'], min: 0 },
    currency: { type: String, default: 'PKR', uppercase: true, trim: true },
    methodLabel: { type: String, required: [true, 'Payment method is required'], trim: true },
    status: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'cancelled', 'refunded'],
      default: 'pending',
      index: true,
    },
  },
  { timestamps: true }
);

// A consultation can only ever be settled once; the controller checks this too, the
// index is what makes it hold under concurrent requests.
paymentSchema.index(
  { consultation: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'paid', consultation: { $type: 'objectId' } },
  }
);

paymentSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('Payment', paymentSchema);
