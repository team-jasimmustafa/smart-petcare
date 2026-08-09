const TrackingEntry = require('../models/TrackingEntry');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getAccessiblePet, ownedPetIds } = require('../utils/access');

const EDITABLE_FIELDS = ['kind', 'value', 'unit', 'recordedAt', 'note'];

function parseDate(value, field) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw ApiError.badRequest(`Invalid ${field} date: ${value}`);
  return date;
}

async function petScopedFilter(req) {
  if (req.query.pet) {
    const { pet } = await getAccessiblePet(req, req.query.pet);
    return { pet: pet._id };
  }
  if (req.user.role === 'owner') {
    return { pet: { $in: await ownedPetIds(req.user.id) } };
  }
  return {};
}

async function findEntryForRequest(req, { write = false } = {}) {
  const entry = await TrackingEntry.findById(req.params.id);
  if (!entry) throw ApiError.notFound('Tracking entry not found');

  await getAccessiblePet(req, entry.pet, { write });
  return entry;
}

const listEntries = asyncHandler(async (req, res) => {
  const filter = await petScopedFilter(req);
  if (req.query.kind) filter.kind = req.query.kind;

  if (req.query.from || req.query.to) {
    filter.recordedAt = {};
    if (req.query.from) filter.recordedAt.$gte = parseDate(req.query.from, 'from');
    if (req.query.to) filter.recordedAt.$lte = parseDate(req.query.to, 'to');
  }

  const entries = await TrackingEntry.find(filter).sort({ recordedAt: -1 });
  res.json({ success: true, count: entries.length, data: entries });
});

const getSummary = asyncHandler(async (req, res) => {
  if (!req.query.pet) throw ApiError.badRequest('Pet is required');

  const { pet } = await getAccessiblePet(req, req.query.pet);

  const grouped = await TrackingEntry.aggregate([
    { $match: { pet: pet._id } },
    { $sort: { recordedAt: -1 } },
    { $group: { _id: '$kind', latest: { $first: '$$ROOT' }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);

  const data = grouped.map((group) => ({
    kind: group._id,
    latest: TrackingEntry.hydrate(group.latest),
    count: group.count,
  }));

  res.json({ success: true, data });
});

const getEntry = asyncHandler(async (req, res) => {
  const entry = await findEntryForRequest(req);
  res.json({ success: true, data: entry });
});

const createEntry = asyncHandler(async (req, res) => {
  if (!req.body.pet) throw ApiError.badRequest('Pet is required');

  const { pet } = await getAccessiblePet(req, req.body.pet, { write: true });

  const payload = { pet: pet._id };
  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) payload[field] = req.body[field];
  });

  const entry = await TrackingEntry.create(payload);
  res.status(201).json({ success: true, data: entry });
});

const updateEntry = asyncHandler(async (req, res) => {
  const entry = await findEntryForRequest(req, { write: true });

  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) entry[field] = req.body[field];
  });

  await entry.save();
  res.json({ success: true, data: entry });
});

const deleteEntry = asyncHandler(async (req, res) => {
  const entry = await findEntryForRequest(req, { write: true });

  await entry.deleteOne();
  res.json({ success: true, data: { id: req.params.id } });
});

module.exports = {
  listEntries,
  getSummary,
  getEntry,
  createEntry,
  updateEntry,
  deleteEntry,
};
