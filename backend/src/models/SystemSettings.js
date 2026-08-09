const mongoose = require('mongoose');

const systemSettingsSchema = new mongoose.Schema(
  {
    adminNotifications: { type: Boolean, default: true },
    vetApplications: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
  },
  { timestamps: true }
);

/** Settings are a singleton: the first document is the only one that is ever used. */
systemSettingsSchema.statics.getSettings = async function getSettings() {
  const existing = await this.findOne().sort({ createdAt: 1 });
  return existing || this.create({});
};

systemSettingsSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('SystemSettings', systemSettingsSchema);
