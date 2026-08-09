const cloudinary = require('../config/cloudinary');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function folderFor(scope) {
  return `${env.cloudinary.folder}/${scope}`;
}

function uploadBuffer(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
    stream.end(buffer);
  });
}

/**
 * Uploads an in-memory file to Cloudinary and returns the fields we persist in Mongo.
 * `scope` becomes a Cloudinary subfolder, e.g. "pets" or "avatars".
 */
async function uploadImage(file, scope = 'misc') {
  if (!env.cloudinary.enabled) {
    throw new ApiError(503, 'Image uploads are unavailable: Cloudinary is not configured');
  }
  if (!file || !file.buffer) {
    throw ApiError.badRequest('No image file received');
  }

  try {
    const result = await uploadBuffer(file.buffer, {
      folder: folderFor(scope),
      resource_type: 'image',
      // Keeps stored originals within a sane size without the client having to resize.
      transformation: [{ width: 1200, height: 1200, crop: 'limit' }, { quality: 'auto' }],
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      format: result.format,
      bytes: result.bytes,
    };
  } catch (error) {
    throw new ApiError(502, `Cloudinary upload failed: ${error.message}`);
  }
}

/** Best-effort cleanup: a failed delete must not break the request that triggered it. */
async function deleteImage(publicId) {
  if (!publicId || !env.cloudinary.enabled) return;

  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (error) {
    console.error(`Cloudinary delete failed for ${publicId}:`, error.message);
  }
}

module.exports = { uploadImage, deleteImage };
