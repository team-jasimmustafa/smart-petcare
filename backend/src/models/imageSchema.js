const { Schema } = require('mongoose');

/**
 * Shared shape for any Cloudinary-hosted image. `publicId` is what lets us delete
 * the remote asset when the document changes or is removed.
 */
const imageSchema = new Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    width: Number,
    height: Number,
    format: String,
    bytes: Number,
  },
  { _id: false }
);

module.exports = imageSchema;
