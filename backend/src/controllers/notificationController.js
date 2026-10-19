const NotificationEvent = require('../models/NotificationEvent');
const NotificationPreferences = require('../models/NotificationPreferences');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { isExpoPushToken } = require('../services/pushService');
const { notifyUser } = require('../services/notify');

const PREFERENCE_FIELDS = [
  'push',
  'email',
  'sms',
  'reminders',
  'healthAlerts',
  'chatMessages',
  'marketing',
];

const EVENT_REF_FIELDS = ['pet', 'reminder', 'consultation', 'payment'];

/** Owners only ever see their own events; admins may read anyone's. */
async function findEventForRequest(req) {
  const event = await NotificationEvent.findById(req.params.id);
  if (!event) throw ApiError.notFound('Notification not found');

  const isOwner = event.owner.toString() === req.user.id;
  if (!isOwner && req.user.role !== 'admin') {
    throw ApiError.forbidden('This notification belongs to another user');
  }
  return event;
}

const getPreferences = asyncHandler(async (req, res) => {
  let preferences = await NotificationPreferences.findOne({ user: req.user.id });
  if (!preferences) preferences = await NotificationPreferences.create({ user: req.user.id });

  res.json({ success: true, data: preferences });
});

const updatePreferences = asyncHandler(async (req, res) => {
  const updates = {};
  PREFERENCE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const preferences = await NotificationPreferences.findOneAndUpdate(
    { user: req.user.id },
    { $set: updates, $setOnInsert: { user: req.user.id } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  res.json({ success: true, data: preferences });
});

const registerPushToken = asyncHandler(async (req, res) => {
  const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
  if (!isExpoPushToken(token)) {
    throw ApiError.badRequest('A valid Expo push token is required');
  }

  await User.findByIdAndUpdate(req.user.id, { $addToSet: { expoPushTokens: token } });
  res.json({ success: true, data: { registered: true } });
});

const unregisterPushToken = asyncHandler(async (req, res) => {
  const token = typeof req.body.token === 'string' ? req.body.token.trim() : '';
  if (!token) throw ApiError.badRequest('Push token is required');

  await User.findByIdAndUpdate(req.user.id, { $pull: { expoPushTokens: token } });
  res.json({ success: true, data: { registered: false } });
});

const listNotifications = asyncHandler(async (req, res) => {
  const filter = { owner: req.user.id };
  if (req.query.kind) filter.kind = req.query.kind;
  if (req.query.unread === 'true') filter.readAt = null;

  const events = await NotificationEvent.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, count: events.length, data: events });
});

const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await NotificationEvent.countDocuments({ owner: req.user.id, readAt: null });
  res.json({ success: true, data: { count } });
});

const createNotification = asyncHandler(async (req, res) => {
  const { owner, kind, title, message } = req.body;
  if (!owner) throw ApiError.badRequest('Owner is required');

  const payload = { owner, kind, title, message };
  EVENT_REF_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) payload[field] = req.body[field];
  });

  const event = await notifyUser({
    userId: owner,
    kind,
    title,
    message,
    pet: payload.pet,
    reminder: payload.reminder,
    consultation: payload.consultation,
    payment: payload.payment,
    createEvent: true,
  });

  res.status(201).json({ success: true, data: event });
});

const markNotificationRead = asyncHandler(async (req, res) => {
  const event = await findEventForRequest(req);

  event.readAt = new Date();
  await event.save();

  res.json({ success: true, data: event });
});

const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const result = await NotificationEvent.updateMany(
    { owner: req.user.id, readAt: null },
    { $set: { readAt: new Date() } }
  );

  res.json({ success: true, data: { updated: result.modifiedCount } });
});

const deleteNotification = asyncHandler(async (req, res) => {
  const event = await findEventForRequest(req);
  await event.deleteOne();

  res.json({ success: true, data: { id: req.params.id } });
});

module.exports = {
  getPreferences,
  updatePreferences,
  registerPushToken,
  unregisterPushToken,
  listNotifications,
  getUnreadCount,
  createNotification,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
};
