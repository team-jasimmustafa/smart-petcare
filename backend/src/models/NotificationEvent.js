const mongoose = require('mongoose');

const notificationEventSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: {
      type: String,
      enum: ['health', 'reminder', 'consultation', 'payment'],
      required: [true, 'Kind is required'],
    },
    title: { type: String, required: [true, 'Title is required'], trim: true },
    message: { type: String, required: [true, 'Message is required'], trim: true },
    readAt: Date,
    pet: { type: mongoose.Schema.Types.ObjectId, ref: 'Pet' },
    reminder: { type: mongoose.Schema.Types.ObjectId, ref: 'Reminder' },
    consultation: { type: mongoose.Schema.Types.ObjectId, ref: 'Consultation' },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment' },
  },
  { timestamps: true }
);

notificationEventSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('NotificationEvent', notificationEventSchema);
