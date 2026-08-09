const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/token');
const { uploadImage, deleteImage } = require('../services/imageService');

const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role } = req.body;

  if (!name || !email || !password) {
    throw ApiError.badRequest('Name, email and password are required');
  }
  if (password.length < 8) {
    throw ApiError.badRequest('Password must be at least 8 characters');
  }
  if (role === 'admin') {
    throw ApiError.forbidden('Admin accounts cannot be self-registered');
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw ApiError.conflict('An account with this email already exists');

  const user = await User.create({ name, email, password, phone, role: role || 'owner' });

  res.status(201).json({
    success: true,
    data: { user: user.toJSON(), token: signToken(user.id) },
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

module.exports = { register, login, me, updateProfile, uploadAvatar };
