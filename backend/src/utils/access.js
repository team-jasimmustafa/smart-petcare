const Pet = require('../models/Pet');
const ApiError = require('./ApiError');

/**
 * Resolves a pet and enforces the project-wide rule: owners may only touch their own
 * pets, while vets and admins may read any pet. `write` narrows that to owners only.
 */
async function getAccessiblePet(req, petId, { write = false } = {}) {
  const pet = await Pet.findById(petId);
  if (!pet) throw ApiError.notFound('Pet not found');

  const isOwner = pet.owner.toString() === req.user.id;

  if (write && !isOwner) throw ApiError.forbidden('Only the pet owner can change this record');
  if (!isOwner && req.user.role === 'owner') {
    throw ApiError.forbidden('This pet belongs to another owner');
  }

  return { pet, isOwner };
}

/** Ids of every pet the caller owns — used to scope list queries for owners. */
async function ownedPetIds(userId) {
  const pets = await Pet.find({ owner: userId }, '_id').lean();
  return pets.map((p) => p._id);
}

module.exports = { getAccessiblePet, ownedPetIds };
