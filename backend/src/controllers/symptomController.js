const SymptomCheck = require('../models/SymptomCheck');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getAccessiblePet, ownedPetIds } = require('../utils/access');

/** Any one of these in a reported symptom means the pet needs care right now. */
const EMERGENCY_KEYWORDS = [
  'bleeding',
  'seizure',
  'collapse',
  'unconscious',
  'breathing',
  'choking',
  'poison',
  'bloat',
];

function assess(answers = []) {
  const present = answers.filter((answer) => answer && answer.present);
  const labels = present.map((answer) => String(answer.symptom || '').trim()).filter(Boolean);

  const isEmergency = labels.some((label) =>
    EMERGENCY_KEYWORDS.some((keyword) => label.toLowerCase().includes(keyword))
  );

  let urgency = 'low';
  if (isEmergency) urgency = 'emergency';
  else if (present.length >= 4) urgency = 'high';
  else if (present.length >= 2) urgency = 'medium';

  if (!present.length) {
    return { summary: 'No symptoms were reported, so urgency is low.', urgency };
  }

  const list = labels.length ? labels.join(', ') : `${present.length} symptom(s)`;
  const summary =
    urgency === 'emergency'
      ? `Reported ${list}. This may be a life-threatening emergency — contact a vet immediately.`
      : `Reported ${list}. Assessed urgency is ${urgency}.`;

  return { summary, urgency };
}

function normalizeAnswers(input) {
  if (!Array.isArray(input) || input.length === 0) {
    throw ApiError.badRequest('At least one answer is required');
  }

  return input.map((answer) => {
    const symptom = typeof answer?.symptom === 'string' ? answer.symptom.trim() : '';
    if (!symptom) throw ApiError.badRequest('Every answer needs a symptom');

    return { symptom, present: Boolean(answer.present), detail: answer.detail };
  });
}

const listSymptomChecks = asyncHandler(async (req, res) => {
  const filter = {};

  if (req.query.pet) {
    await getAccessiblePet(req, req.query.pet);
    filter.pet = req.query.pet;
  } else if (req.user.role === 'owner') {
    filter.pet = { $in: await ownedPetIds(req.user.id) };
  }

  if (req.query.urgency) filter.urgency = req.query.urgency;

  const checks = await SymptomCheck.find(filter)
    .sort({ createdAt: -1 })
    .populate('pet', 'name species');

  res.json({ success: true, count: checks.length, data: checks });
});

const getSymptomCheck = asyncHandler(async (req, res) => {
  const check = await SymptomCheck.findById(req.params.id).populate('pet', 'name species');
  if (!check) throw ApiError.notFound('Symptom check not found');

  await getAccessiblePet(req, check.pet?._id || check.pet);

  res.json({ success: true, data: check });
});

const createSymptomCheck = asyncHandler(async (req, res) => {
  const { pet, answers } = req.body;
  if (!pet) throw ApiError.badRequest('A pet is required');

  await getAccessiblePet(req, pet, { write: true });

  const normalized = normalizeAnswers(answers);
  const { summary, urgency } = assess(normalized);

  const check = await SymptomCheck.create({ pet, answers: normalized, summary, urgency });

  res.status(201).json({ success: true, data: check });
});

const deleteSymptomCheck = asyncHandler(async (req, res) => {
  const check = await SymptomCheck.findById(req.params.id);
  if (!check) throw ApiError.notFound('Symptom check not found');

  if (req.user.role !== 'admin') {
    await getAccessiblePet(req, check.pet, { write: true });
  }

  await check.deleteOne();

  res.json({ success: true, data: { id: req.params.id } });
});

module.exports = {
  assess,
  listSymptomChecks,
  getSymptomCheck,
  createSymptomCheck,
  deleteSymptomCheck,
};
