const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

// Files stay in memory because they are streamed straight to Cloudinary, never to disk.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.maxUploadBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(ApiError.badRequest(`Unsupported file type: ${file.mimetype}`));
  },
});

const singleImage = (field = 'image') => (req, res, next) =>
  upload.single(field)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const limitMb = (env.maxUploadBytes / (1024 * 1024)).toFixed(1);
      const message =
        error.code === 'LIMIT_FILE_SIZE'
          ? `Image is too large. Maximum size is ${limitMb} MB`
          : error.message;
      return next(ApiError.badRequest(message));
    }
    next(error);
  });

module.exports = { singleImage, ALLOWED_MIME_TYPES };
