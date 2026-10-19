const mongoose = require('mongoose');

const reminderSchema = new mongoose.Schema(
  {
    pet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pet',
      required: [true, 'Pet is required'],
      index: true,
    },
    kind: {
      type: String,
      enum: ['vaccination', 'medication', 'appointment', 'grooming', 'feeding', 'other'],
      default: 'other',
    },
    title: { type: String, required: [true, 'Title is required'], trim: true },
    dueAt: { type: Date, required: [true, 'Due date is required'], index: true },
    repeat: { type: String, enum: ['daily', 'weekly', 'monthly', 'yearly'] },
    completedAt: Date,
    notes: String,
    /** Set when a due-reminder push (and in-app event) has already been delivered. */
    notifiedAt: Date,
  },
  { timestamps: true }
);

reminderSchema.index({ pet: 1, dueAt: 1 });

reminderSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('Reminder', reminderSchema);
