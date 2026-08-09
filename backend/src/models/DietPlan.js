const mongoose = require('mongoose');

const dietItemSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Item name is required'], trim: true },
  amount: { type: String, trim: true },
  time: { type: String, trim: true },
  notes: String,
});

dietItemSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

const dietPlanSchema = new mongoose.Schema(
  {
    pet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pet',
      required: [true, 'Pet is required'],
      index: true,
    },
    title: { type: String, required: [true, 'Title is required'], trim: true },
    dailyCalories: { type: Number, min: 0 },
    waterMl: { type: Number, min: 0 },
    items: [dietItemSchema],
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

dietPlanSchema.index({ pet: 1, active: 1 });
dietPlanSchema.index({ pet: 1, createdAt: -1 });

dietPlanSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('DietPlan', dietPlanSchema);
