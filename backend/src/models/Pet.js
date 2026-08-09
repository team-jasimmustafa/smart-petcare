const mongoose = require('mongoose');
const imageSchema = require('./imageSchema');

const petSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: [true, 'Pet name is required'], trim: true },
    species: {
      type: String,
      enum: ['dog', 'cat', 'bird', 'rabbit', 'other'],
      required: [true, 'Species is required'],
    },
    breed: { type: String, trim: true },
    sex: { type: String, enum: ['male', 'female', 'unknown'], default: 'unknown' },
    birthDate: Date,
    weightKg: { type: Number, min: 0 },
    image: imageSchema,
    color: String,
    microchipId: String,
    notes: String,
  },
  { timestamps: true }
);

petSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('Pet', petSchema);
