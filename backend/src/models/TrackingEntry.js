const mongoose = require('mongoose');

const trackingEntrySchema = new mongoose.Schema(
  {
    pet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pet',
      required: [true, 'Pet is required'],
      index: true,
    },
    kind: {
      type: String,
      enum: ['weight', 'activity', 'water', 'food', 'medication', 'mood'],
      required: [true, 'Kind is required'],
    },
    value: { type: Number, required: [true, 'Value is required'] },
    unit: { type: String, required: [true, 'Unit is required'], trim: true },
    recordedAt: { type: Date, default: Date.now, index: true },
    note: String,
  },
  { timestamps: true }
);

trackingEntrySchema.index({ pet: 1, recordedAt: -1 });
trackingEntrySchema.index({ pet: 1, kind: 1, recordedAt: -1 });

trackingEntrySchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('TrackingEntry', trackingEntrySchema);
