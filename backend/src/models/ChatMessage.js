const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    name: String,
    mimeType: String,
  },
  { _id: false }
);

const chatMessageSchema = new mongoose.Schema(
  {
    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Consultation',
      required: true,
      index: true,
    },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, trim: true },
    sentAt: { type: Date, default: Date.now },
    readAt: Date,
    attachment: attachmentSchema,
  },
  { timestamps: true }
);

chatMessageSchema.pre('validate', function requireContent() {
  if (!this.body && !this.attachment?.url) {
    this.invalidate('body', 'A message needs either text or an attachment');
  }
});

chatMessageSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
