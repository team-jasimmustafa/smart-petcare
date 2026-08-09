const mongoose = require('mongoose');
const imageSchema = require('./imageSchema');

const guidanceArticleSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: [
        'emergency',
        'first-aid',
        'pet-care',
        'vaccination',
        'nutrition',
        'wellness',
        'medication',
        'behavior',
      ],
      required: [true, 'Category is required'],
      index: true,
    },
    title: { type: String, required: [true, 'Title is required'], trim: true },
    summary: { type: String, required: [true, 'Summary is required'], trim: true },
    body: { type: String, required: [true, 'Body is required'] },
    species: [{ type: String, enum: ['dog', 'cat', 'bird', 'rabbit', 'other'] }],
    emergency: { type: Boolean, default: false },
    image: imageSchema,
  },
  { timestamps: true }
);

guidanceArticleSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('GuidanceArticle', guidanceArticleSchema);
