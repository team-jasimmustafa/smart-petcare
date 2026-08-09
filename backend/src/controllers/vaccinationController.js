const Vaccination = require('../models/Vaccination');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getAccessiblePet, ownedPetIds } = require('../utils/access');

const EDITABLE_FIELDS = [
  'vaccine',
  'administeredAt',
  'nextDueAt',
  'veterinarian',
  'clinic',
  'batchNumber',
];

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

async function findVaccinationForRequest(req, { write = false } = {}) {
  const vaccination = await Vaccination.findById(req.params.id);
  if (!vaccination) throw ApiError.notFound('Vaccination not found');

  await getAccessiblePet(req, vaccination.pet, { write });
  return vaccination;
}

const listVaccinations = asyncHandler(async (req, res) => {
  const filter = await petScopedFilter(req);
  if (req.query.status) filter.status = req.query.status;

  const vaccinations = await Vaccination.find(filter).sort({ administeredAt: -1 });
  res.json({ success: true, count: vaccinations.length, data: vaccinations });
});

const listDueVaccinations = asyncHandler(async (req, res) => {
  const filter = await petScopedFilter(req);
  filter.status = { $in: ['due', 'overdue'] };

  const vaccinations = await Vaccination.find(filter).sort({ nextDueAt: 1 });
  res.json({ success: true, count: vaccinations.length, data: vaccinations });
});

const getVaccination = asyncHandler(async (req, res) => {
  const vaccination = await findVaccinationForRequest(req);
  res.json({ success: true, data: vaccination });
});

const createVaccination = asyncHandler(async (req, res) => {
  if (!req.body.pet) throw ApiError.badRequest('Pet is required');

  const { pet } = await getAccessiblePet(req, req.body.pet, { write: true });

  const payload = { pet: pet._id };
  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) payload[field] = req.body[field];
  });

  const vaccination = await Vaccination.create(payload);
  res.status(201).json({ success: true, data: vaccination });
});

const updateVaccination = asyncHandler(async (req, res) => {
  const vaccination = await findVaccinationForRequest(req, { write: true });

  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) vaccination[field] = req.body[field];
  });

  await vaccination.save();
  res.json({ success: true, data: vaccination });
});

const deleteVaccination = asyncHandler(async (req, res) => {
  const vaccination = await findVaccinationForRequest(req, { write: true });

  await vaccination.deleteOne();
  res.json({ success: true, data: { id: req.params.id } });
});

module.exports = {
  listVaccinations,
  listDueVaccinations,
  getVaccination,
  createVaccination,
  updateVaccination,
  deleteVaccination,
};
