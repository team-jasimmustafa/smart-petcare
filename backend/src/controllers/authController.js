const crypto = require('crypto');
const User = require('../models/User');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/token');
const { uploadImage, deleteImage } = require('../services/imageService');

const MIN_PASSWORD_LENGTH = 8;
const RESET_TTL_MINUTES = 10;

const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role } = req.body;

  if (!name || !email || !password) {
    throw ApiError.badRequest('Name, email and password are required');
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw ApiError.badRequest(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if (role === 'admin') {
    throw ApiError.forbidden('Admin accounts cannot be self-registered');
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw ApiError.conflict('An account with this email already exists');

  const user = await User.create({ name, email, password, phone, role: role || 'owner' });

  // A vet cannot sign in until an admin approves them, so handing back a token here
  // would let them straight past the check that login enforces.
  const awaitingApproval = user.role === 'vet' && user.vetApprovalStatus !== 'approved';

  res.status(201).json({
    success: true,
    data: {
      user: user.toJSON(),
      token: awaitingApproval ? null : signToken(user.id),
      ...(awaitingApproval
        ? { message: 'Your veterinarian account is awaiting admin approval' }
        : {}),
    },
  });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) throw ApiError.badRequest('Email and password are required');

  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  if (user.accountStatus === 'suspended') {
    throw ApiError.forbidden('Account is suspended. Contact support.');
  }
  if (user.role === 'vet' && user.vetApprovalStatus !== 'approved') {
    throw ApiError.forbidden('Your veterinarian account is awaiting approval');
  }

  res.json({ success: true, data: { user: user.toJSON(), token: signToken(user.id) } });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user.toJSON() });
});

const updateProfile = asyncHandler(async (req, res) => {
  const editable = [
    'name',
    'phone',
    'clinicName',
    'qualification',
    'specialty',
    'experienceYears',
    'consultationFeeCents',
  ];

  editable.forEach((field) => {
    if (req.body[field] !== undefined) req.user[field] = req.body[field];
  });

  await req.user.save();
  res.json({ success: true, data: req.user.toJSON() });
});

const uploadAvatar = asyncHandler(async (req, res) => {
  const previous = req.user.avatar?.publicId;

  req.user.avatar = await uploadImage(req.file, 'avatars');
  await req.user.save();

  await deleteImage(previous);

  res.json({ success: true, data: req.user.toJSON() });
});

const GENERIC_RESET_MESSAGE =
  'If an account exists for that email, a reset code has been sent to it.';

async function findUserForReset(email) {
  if (!email) throw ApiError.badRequest('Email is required');
  return User.findOne({ email: email.toLowerCase() }).select('+passwordResetHash +passwordResetExpires');
}

const forgotPassword = asyncHandler(async (req, res) => {
  const user = await findUserForReset(req.body.email);

  // The response is identical whether or not the account exists, so this endpoint
  // cannot be used to discover which emails are registered.
  if (!user) {
    return res.json({ success: true, data: { message: GENERIC_RESET_MESSAGE } });
  }

  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await user.setResetCode(code, RESET_TTL_MINUTES);
  await user.save();

  // No mail provider is wired up yet. Expose the code outside production, or when
  // SHOW_RESET_CODE=true (useful for FYP demos on Render without an inbox).
  const exposeCode = env.nodeEnv === 'development' || process.env.SHOW_RESET_CODE === 'true';

  res.json({
    success: true,
    data: {
      message: GENERIC_RESET_MESSAGE,
      ...(exposeCode ? { code } : {}),
    },
  });
});

const verifyResetCode = asyncHandler(async (req, res) => {
  const { email, code } = req.body;
  if (!code) throw ApiError.badRequest('Code is required');

  const user = await findUserForReset(email);
  if (!user || !(await user.isResetCodeValid(code))) {
    throw ApiError.badRequest('Reset code is invalid or has expired');
  }

  res.json({ success: true, data: { message: 'Code accepted' } });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { email, code, password } = req.body;
  if (!code) throw ApiError.badRequest('Code is required');
  if (!password || password.length < MIN_PASSWORD_LENGTH) {
    throw ApiError.badRequest(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  const user = await findUserForReset(email);
  if (!user || !(await user.isResetCodeValid(code))) {
    throw ApiError.badRequest('Reset code is invalid or has expired');
  }

  user.password = password;
  user.clearResetCode();
  await user.save();

  res.json({ success: true, data: { message: 'Password updated. You can sign in now.' } });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    throw ApiError.badRequest('Current and new password are required');
  }
  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    throw ApiError.badRequest(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  const user = await User.findById(req.user.id).select('+password');
  // 400 rather than 401: the caller is authenticated, and a 401 would make the app's
  // global handler sign them out over a mistyped password.
  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect');
  }

  user.password = newPassword;
  await user.save();

  res.json({ success: true, data: { message: 'Password changed' } });
});

module.exports = {
  register,
  login,
  me,
  updateProfile,
  uploadAvatar,
  forgotPassword,
  verifyResetCode,
  resetPassword,
  changePassword,
};
