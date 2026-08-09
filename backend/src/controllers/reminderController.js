const Reminder = require('../models/Reminder');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getAccessiblePet, ownedPetIds } = require('../utils/access');

const EDITABLE_FIELDS = ['kind', 'title', 'dueAt', 'repeat', 'completedAt', 'notes'];

const REPEAT_STEP = {
  daily: (date) => date.setDate(date.getDate() + 1),
  weekly: (date) => date.setDate(date.getDate() + 7),
  monthly: (date) => date.setMonth(date.getMonth() + 1),
  yearly: (date) => date.setFullYear(date.getFullYear() + 1),
};

function nextDueAt(dueAt, repeat) {
  const next = new Date(dueAt);
  REPEAT_STEP[repeat](next);
  return next;
}

async function petScopedFilter(req) {
  if (req.query.pet) {
    const { pet } = await getAccessiblePet(req, req.query.pet);
    return { pet: pet._id };
  }
  if (req.user.role === 'owner') {
    return { pet: { $in: await ownedPetIds(req.user.id) } };
  }
  return {};
}

async function findReminderForRequest(req, { write = false } = {}) {
  const reminder = await Reminder.findById(req.params.id);
  if (!reminder) throw ApiError.notFound('Reminder not found');

  await getAccessiblePet(req, reminder.pet, { write });
  return reminder;
}

const listReminders = asyncHandler(async (req, res) => {
  const filter = await petScopedFilter(req);

  if (req.query.kind) filter.kind = req.query.kind;
  if (req.query.upcoming === 'true') {
    filter.dueAt = { $gte: new Date() };
    filter.completedAt = null;
  }

  const reminders = await Reminder.find(filter).sort({ dueAt: 1 });
  res.json({ success: true, count: reminders.length, data: reminders });
});

const getReminder = asyncHandler(async (req, res) => {
  const reminder = await findReminderForRequest(req);
  res.json({ success: true, data: reminder });
});

const createReminder = asyncHandler(async (req, res) => {
  if (!req.body.pet) throw ApiError.badRequest('Pet is required');

  const { pet } = await getAccessiblePet(req, req.body.pet, { write: true });

  const payload = { pet: pet._id };
  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) payload[field] = req.body[field];
  });

  const reminder = await Reminder.create(payload);
  res.status(201).json({ success: true, data: reminder });
});

const updateReminder = asyncHandler(async (req, res) => {
  const reminder = await findReminderForRequest(req, { write: true });

  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) reminder[field] = req.body[field];
  });

  await reminder.save();
  res.json({ success: true, data: reminder });
});

const deleteReminder = asyncHandler(async (req, res) => {
  const reminder = await findReminderForRequest(req, { write: true });

  await reminder.deleteOne();
  res.json({ success: true, data: { id: req.params.id } });
});

const completeReminder = asyncHandler(async (req, res) => {
  const reminder = await findReminderForRequest(req, { write: true });

  reminder.completedAt = new Date();
  await reminder.save();

  let next = null;
  if (reminder.repeat) {
    next = await Reminder.create({
      pet: reminder.pet,
      kind: reminder.kind,
      title: reminder.title,
      dueAt: nextDueAt(reminder.dueAt, reminder.repeat),
      repeat: reminder.repeat,
      notes: reminder.notes,
    });
  }

  res.json({ success: true, data: { completed: reminder, next } });
});

module.exports = {
  listReminders,
  getReminder,
  createReminder,
  updateReminder,
  deleteReminder,
  completeReminder,
};
