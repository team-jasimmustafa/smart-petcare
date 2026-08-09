const User = require('../models/User');
const Pet = require('../models/Pet');
const Consultation = require('../models/Consultation');
const Payment = require('../models/Payment');
const SystemSettings = require('../models/SystemSettings');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const ACCOUNT_STATUSES = ['active', 'suspended'];
const APPROVAL_DECISIONS = ['approved', 'rejected'];
const SETTING_FIELDS = ['adminNotifications', 'vetApplications', 'maintenanceMode'];

function countsByKey(rows) {
  return rows.reduce((acc, row) => {
    if (row._id) acc[row._id] = row.count;
    return acc;
  }, {});
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const getStats = asyncHandler(async (req, res) => {
  const [usersByRole, totalPets, consultationsByStatus, revenue, pendingVets] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Pet.countDocuments(),
    Consultation.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Payment.aggregate([
      { $match: { status: 'paid' } },
      { $group: { _id: null, total: { $sum: '$amountCents' } } },
    ]),
    User.countDocuments({ role: 'vet', vetApprovalStatus: 'pending' }),
  ]);

  const roles = countsByKey(usersByRole);
  const consultations = countsByKey(consultationsByStatus);

  res.json({
    success: true,
    data: {
      users: {
        total: Object.values(roles).reduce((sum, count) => sum + count, 0),
        owners: roles.owner || 0,
        vets: roles.vet || 0,
        admins: roles.admin || 0,
      },
      pets: totalPets,
      consultations: {
        total: Object.values(consultations).reduce((sum, count) => sum + count, 0),
        requested: consultations.requested || 0,
        scheduled: consultations.scheduled || 0,
        active: consultations.active || 0,
        completed: consultations.completed || 0,
        cancelled: consultations.cancelled || 0,
      },
      revenueCents: revenue[0]?.total || 0,
      pendingVetApprovals: pendingVets,
    },
  });
});

const listUsers = asyncHandler(async (req, res) => {
  const filter = {};

  if (req.query.role) filter.role = req.query.role;
  if (req.query.status) filter.accountStatus = req.query.status;

  if (req.query.q) {
    const term = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    filter.$or = [{ name: term }, { email: term }];
  }

  const users = await User.find(filter).sort({ createdAt: -1 });

  res.json({ success: true, count: users.length, data: users });
});

const getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');

  res.json({ success: true, data: user });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const { accountStatus } = req.body;

  if (!ACCOUNT_STATUSES.includes(accountStatus)) {
    throw ApiError.badRequest('Account status must be active or suspended');
  }
  if (req.params.id === req.user.id && accountStatus === 'suspended') {
    throw ApiError.conflict('You cannot suspend your own account');
  }

  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');

  user.accountStatus = accountStatus;
  await user.save();

  res.json({ success: true, data: user });
});

const listVetApprovals = asyncHandler(async (req, res) => {
  const vets = await User.find({ role: 'vet', vetApprovalStatus: 'pending' }).sort({
    createdAt: -1,
  });

  res.json({ success: true, count: vets.length, data: vets });
});

const decideVetApproval = asyncHandler(async (req, res) => {
  const { status } = req.body;

  if (!APPROVAL_DECISIONS.includes(status)) {
    throw ApiError.badRequest('Status must be approved or rejected');
  }

  const vet = await User.findById(req.params.id);
  if (!vet) throw ApiError.notFound('User not found');
  if (vet.role !== 'vet') throw ApiError.badRequest('This user is not a veterinarian');

  vet.vetApprovalStatus = status;
  await vet.save();

  res.json({ success: true, data: vet });
});

const getSettings = asyncHandler(async (req, res) => {
  const settings = await SystemSettings.getSettings();
  res.json({ success: true, data: settings });
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await SystemSettings.getSettings();

  SETTING_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) settings[field] = Boolean(req.body[field]);
  });

  await settings.save();

  res.json({ success: true, data: settings });
});

module.exports = {
  getStats,
  listUsers,
  getUser,
  updateUserStatus,
  listVetApprovals,
  decideVetApproval,
  getSettings,
  updateSettings,
};
