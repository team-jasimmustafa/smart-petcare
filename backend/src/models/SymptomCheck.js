const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema(
  {
    symptom: { type: String, required: [true, 'Symptom is required'], trim: true },
    present: { type: Boolean, default: false },
    detail: { type: String, trim: true },
  },
  { _id: false }
);

const symptomCheckSchema = new mongoose.Schema(
  {
    pet: { type: mongoose.Schema.Types.ObjectId, ref: 'Pet', required: true, index: true },
    answers: { type: [answerSchema], default: [] },
    summary: String,
    urgency: { type: String, enum: ['low', 'medium', 'high', 'emergency'], default: 'low' },
    guidance: [{ type: mongoose.Schema.Types.ObjectId, ref: 'GuidanceArticle' }],
  },
  { timestamps: true }
);

symptomCheckSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => {
    ret.id = ret._id?.toString();
    delete ret._id;
    return ret;
  },
});

module.exports = mongoose.model('SymptomCheck', symptomCheckSchema);
