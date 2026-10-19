const Pet = require('../models/Pet');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { uploadImage, deleteImage } = require('../services/imageService');

const EDITABLE_FIELDS = [
  'name',
  'species',
  'breed',
  'sex',
  'birthDate',
  'weightKg',
  'color',
  'microchipId',
  'notes',
];

/** Owners only ever see their own pets; vets and admins can read any pet. */
async function findPetForRequest(req) {
  const pet = await Pet.findById(req.params.id);
  if (!pet) throw ApiError.notFound('Pet not found');

  const isOwner = pet.owner.toString() === req.user.id;
  if (!isOwner && req.user.role === 'owner') {
    throw ApiError.forbidden('This pet belongs to another owner');
  }
  return { pet, isOwner };
}

const listPets = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'owner' ? { owner: req.user.id } : {};
  if (req.query.owner && req.user.role !== 'owner') filter.owner = req.query.owner;

  const pets = await Pet.find(filter)
    .populate('owner', 'name email phone avatar role')
    .sort({ createdAt: -1 });
  res.json({ success: true, count: pets.length, data: pets });
});

const getPet = asyncHandler(async (req, res) => {
  const { pet } = await findPetForRequest(req);
  await pet.populate('owner', 'name email phone avatar role');
  res.json({ success: true, data: pet });
});

const createPet = asyncHandler(async (req, res) => {
  const payload = { owner: req.user.id };
  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) payload[field] = req.body[field];
  });

  if (req.file) payload.image = await uploadImage(req.file, 'pets');

  const pet = await Pet.create(payload);
  res.status(201).json({ success: true, data: pet });
});

const updatePet = asyncHandler(async (req, res) => {
  const { pet, isOwner } = await findPetForRequest(req);
  if (!isOwner) throw ApiError.forbidden('Only the owner can edit this pet');

  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) pet[field] = req.body[field];
  });

  const previous = pet.image?.publicId;
  if (req.file) pet.image = await uploadImage(req.file, 'pets');

  await pet.save();
  if (req.file) await deleteImage(previous);

  res.json({ success: true, data: pet });
});

const uploadPetImage = asyncHandler(async (req, res) => {
  const { pet, isOwner } = await findPetForRequest(req);
  if (!isOwner) throw ApiError.forbidden('Only the owner can change this pet photo');

  const previous = pet.image?.publicId;
  pet.image = await uploadImage(req.file, 'pets');
  await pet.save();

  await deleteImage(previous);

  res.json({ success: true, data: pet });
});

const deletePet = asyncHandler(async (req, res) => {
  const { pet, isOwner } = await findPetForRequest(req);
  if (!isOwner) throw ApiError.forbidden('Only the owner can delete this pet');

  await pet.deleteOne();
  await deleteImage(pet.image?.publicId);

  res.json({ success: true, data: { id: req.params.id } });
});

module.exports = { listPets, getPet, createPet, updatePet, uploadPetImage, deletePet };
