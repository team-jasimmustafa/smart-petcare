const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Directory payload includes status fields so the app can map a full User without
// guessing, while still omitting password and private auth fields.
const PUBLIC_FIELDS =
  'name email avatar clinicName qualification specialty experienceYears consultationFeeCents role accountStatus vetApprovalStatus createdAt';

const APPROVED_VET = { role: 'vet', vetApprovalStatus: 'approved', accountStatus: 'active' };

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const listVets = asyncHandler(async (req, res) => {
  const filter = { ...APPROVED_VET };

  if (req.query.specialty) filter.specialty = req.query.specialty;
  if (req.query.q) {
    const term = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ name: term }, { clinicName: term }];
  }

  const vets = await User.find(filter, PUBLIC_FIELDS).sort({ name: 1 });
  res.json({ success: true, count: vets.length, data: vets });
});

const listSpecialties = asyncHandler(async (req, res) => {
  const specialties = (await User.distinct('specialty', APPROVED_VET))
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  res.json({ success: true, count: specialties.length, data: specialties });
});

const getVet = asyncHandler(async (req, res) => {
  const vet = await User.findOne({ _id: req.params.id, ...APPROVED_VET }, PUBLIC_FIELDS);
  if (!vet) throw ApiError.notFound('Veterinarian not found');

  res.json({ success: true, data: vet });
});

module.exports = { listVets, listSpecialties, getVet };
