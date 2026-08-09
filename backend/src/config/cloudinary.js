const { v2: cloudinary } = require('cloudinary');
const env = require('./env');

if (env.cloudinary.enabled) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
} else {
  console.warn('Warning: Cloudinary is not configured. Image uploads will be rejected.');
}

module.exports = cloudinary;
