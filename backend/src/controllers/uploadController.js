const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { uploadImage, deleteImage } = require('../services/imageService');

const ALLOWED_SCOPES = ['pets', 'avatars', 'guidance', 'chat', 'misc'];

/**
 * Standalone upload for flows that need a URL before the owning document exists
 * (for example the add-pet form picking a photo before the pet is saved).
 */
const uploadStandaloneImage = asyncHandler(async (req, res) => {
  const scope = req.params.scope || 'misc';
  if (!ALLOWED_SCOPES.includes(scope)) {
    throw ApiError.badRequest(`Unknown upload scope. Use one of: ${ALLOWED_SCOPES.join(', ')}`);
  }

  const image = await uploadImage(req.file, scope);
  res.status(201).json({ success: true, data: image });
});

const destroyImage = asyncHandler(async (req, res) => {
  const { publicId } = req.body;
  if (!publicId) throw ApiError.badRequest('publicId is required');

  await deleteImage(publicId);
  res.json({ success: true, data: { publicId } });
});

module.exports = { uploadStandaloneImage, destroyImage, ALLOWED_SCOPES };
