const PetAlert = require('../models/PetAlert');
const Pet = require('../models/Pet');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyUser } = require('../services/notify');

/** Owners only ever see their own alerts; admins may read anyone's. */
async function findAlertForRequest(req) {
  const alert = await PetAlert.findById(req.params.id);
  if (!alert) throw ApiError.notFound('Alert not found');

  const isOwner = alert.owner.toString() === req.user.id;
  if (!isOwner && req.user.role !== 'admin') {
    throw ApiError.forbidden('This alert belongs to another user');
  }
  return alert;
}

const listAlerts = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin' ? {} : { owner: req.user.id };
  if (req.query.owner && req.user.role === 'admin') filter.owner = req.query.owner;
  if (req.query.severity) filter.severity = req.query.severity;
  if (req.query.unread === 'true') filter.readAt = null;

  const alerts = await PetAlert.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, count: alerts.length, data: alerts });
});

const createAlert = asyncHandler(async (req, res) => {
  const { owner, pet, title, message, severity } = req.body;

  let targetOwner = req.user.id;
  if (owner && owner !== req.user.id) {
    if (req.user.role === 'owner') {
      throw ApiError.forbidden('You can only create alerts for yourself');
    }
    targetOwner = owner;
  }

  if (pet) {
    const petDoc = await Pet.findById(pet);
    if (!petDoc) throw ApiError.notFound('Pet not found');
    if (petDoc.owner.toString() !== targetOwner.toString()) {
      throw ApiError.badRequest('Pet does not belong to the alert owner');
    }
  }

  const alert = await PetAlert.create({
    owner: targetOwner,
    pet: pet || undefined,
    title,
    message,
    severity,
  });

  void notifyUser({
    userId: targetOwner,
    kind: 'health',
    title,
    message,
    pet,
    createEvent: false,
  });

  res.status(201).json({ success: true, data: alert });
});

const markAlertRead = asyncHandler(async (req, res) => {
  const alert = await findAlertForRequest(req);

  alert.readAt = new Date();
  await alert.save();

  res.json({ success: true, data: alert });
});

const markAllAlertsRead = asyncHandler(async (req, res) => {
  const result = await PetAlert.updateMany(
    { owner: req.user.id, readAt: null },
    { $set: { readAt: new Date() } }
  );

  res.json({ success: true, data: { updated: result.modifiedCount } });
});

const deleteAlert = asyncHandler(async (req, res) => {
  const alert = await findAlertForRequest(req);
  await alert.deleteOne();

  res.json({ success: true, data: { id: req.params.id } });
});

module.exports = { listAlerts, createAlert, markAlertRead, markAllAlertsRead, deleteAlert };
