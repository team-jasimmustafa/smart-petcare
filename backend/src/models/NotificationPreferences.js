const mongoose = require('mongoose');

const notificationPreferencesSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    push: { type: Boolean, default: true },
    email: { type: Boolean, default: true },
    sms: { type: Boolean, default: true },
    reminders: { type: Boolean, default: true },
    healthAlerts: { type: Boolean, default: true },
    chatMessages: { type: Boolean, default: true },
    marketing: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationPreferencesSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('NotificationPreferences', notificationPreferencesSchema);
