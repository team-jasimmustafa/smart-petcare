const ChatMessage = require('../models/ChatMessage');
const Consultation = require('../models/Consultation');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getAccessiblePet } = require('../utils/access');
const { uploadImage } = require('../services/imageService');
const { notifyUser } = require('../services/notify');

const STATUSES = ['requested', 'scheduled', 'active', 'completed', 'cancelled'];

const ALLOWED_TRANSITIONS = {
  requested: ['scheduled', 'cancelled'],
  scheduled: ['active', 'cancelled'],
  active: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const EDITABLE_WHILE_OPEN = ['reason', 'scheduledAt'];

const DEFAULT_FEE_CENTS = 300000;

const POPULATE_CONSULTATION = [
  { path: 'owner', select: 'name email phone avatar role' },
  { path: 'pet', select: 'name species image owner' },
  { path: 'vet', select: 'name clinicName specialty avatar role' },
];

/** Always expose flat display names so mobile clients do not depend on nested populate shape. */
function presentConsultation(doc) {
  const json = typeof doc.toJSON === 'function' ? doc.toJSON() : doc;
  const owner = json.owner && typeof json.owner === 'object' ? json.owner : null;
  const vet = json.vet && typeof json.vet === 'object' ? json.vet : null;
  const pet = json.pet && typeof json.pet === 'object' ? json.pet : null;

  const pickName = (...candidates) => {
    for (const value of candidates) {
      if (typeof value !== 'string') continue;
      const trimmed = value.trim();
      if (!trimmed || /^[a-f\d]{24}$/i.test(trimmed)) continue;
      return trimmed;
    }
    return undefined;
  };

  return {
    ...json,
    ownerName: pickName(json.ownerName, owner?.name),
    vetName: pickName(json.vetName, vet?.name),
    petName: pickName(json.petName, pet?.name),
  };
}

/** Owners see their own consultations, vets the ones assigned to them, admins everything. */
function visibilityFilter(req) {
  if (req.user.role === 'owner') return { owner: req.user.id };
  if (req.user.role === 'vet') return { vet: req.user.id };
  return {};
}

/**
 * Single access gate for consultations and their chat messages: the owner, the assigned
 * vet and admins get through, nobody else does.
 */
async function getVisibleConsultation(req) {
  const consultation = await Consultation.findById(req.params.id);
  if (!consultation) throw ApiError.notFound('Consultation not found');

  const isOwner = consultation.owner.toString() === req.user.id;
  const isVet = consultation.vet.toString() === req.user.id;
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isVet && !isAdmin) {
    throw ApiError.forbidden('You do not have access to this consultation');
  }

  return { consultation, isOwner, isVet, isAdmin };
}

const listConsultations = asyncHandler(async (req, res) => {
  const filter = {};

  if (req.query.status) filter.status = req.query.status;
  if (req.query.pet) filter.pet = req.query.pet;
  if (req.query.vet) filter.vet = req.query.vet;

  // Applied last so a query string can narrow the result set but never widen it.
  Object.assign(filter, visibilityFilter(req));

  const consultations = await Consultation.find(filter)
    .populate(POPULATE_CONSULTATION)
    .sort({ scheduledAt: -1, createdAt: -1 });

  res.json({
    success: true,
    count: consultations.length,
    data: consultations.map(presentConsultation),
  });
});

const getConsultation = asyncHandler(async (req, res) => {
  const { consultation } = await getVisibleConsultation(req);

  await consultation.populate(POPULATE_CONSULTATION);

  let presented = presentConsultation(consultation);

  // If populate did not attach a name (legacy / partial docs), resolve it explicitly.
  if (!presented.ownerName) {
    const ownerId =
      consultation.owner && typeof consultation.owner === 'object'
        ? consultation.owner._id || consultation.owner.id
        : consultation.owner;
    if (ownerId) {
      const owner = await User.findById(ownerId).select('name email phone avatar role');
      if (owner) {
        presented = {
          ...presented,
          owner: owner.toJSON(),
          ownerName: owner.name,
        };
      }
    }
  }

  res.json({ success: true, data: presented });
});

const createConsultation = asyncHandler(async (req, res) => {
  const { pet, vet, reason, scheduledAt } = req.body;

  if (!pet || !vet || !reason) {
    throw ApiError.badRequest('Pet, vet and reason are required');
  }

  await getAccessiblePet(req, pet, { write: true });

  const veterinarian = await User.findById(vet);
  if (!veterinarian || veterinarian.role !== 'vet') {
    throw ApiError.badRequest('Selected veterinarian was not found');
  }
  if (veterinarian.vetApprovalStatus !== 'approved') {
    throw ApiError.badRequest('Selected veterinarian is not approved yet');
  }

  const consultation = await Consultation.create({
    owner: req.user.id,
    pet,
    vet,
    reason,
    scheduledAt,
    // The fee is always taken from the vet profile, never from the request body.
    feeCents: veterinarian.consultationFeeCents ?? DEFAULT_FEE_CENTS,
  });

  await consultation.populate(POPULATE_CONSULTATION);

  void notifyUser({
    userId: veterinarian.id,
    kind: 'consultation',
    title: 'New consultation request',
    message: reason,
    pet,
    consultation: consultation.id,
  });

  res.status(201).json({ success: true, data: presentConsultation(consultation) });
});

const updateConsultation = asyncHandler(async (req, res) => {
  const { consultation, isOwner, isAdmin } = await getVisibleConsultation(req);

  if (!isOwner && !isAdmin) throw ApiError.forbidden('Only the owner can edit this consultation');
  if (!['requested', 'scheduled'].includes(consultation.status)) {
    throw ApiError.conflict(`A ${consultation.status} consultation can no longer be edited`);
  }

  EDITABLE_WHILE_OPEN.forEach((field) => {
    if (req.body[field] !== undefined) consultation[field] = req.body[field];
  });

  await consultation.save();
  await consultation.populate(POPULATE_CONSULTATION);
  res.json({ success: true, data: presentConsultation(consultation) });
});

const updateConsultationStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const { consultation, isVet, isAdmin } = await getVisibleConsultation(req);

  if (!status || !STATUSES.includes(status)) {
    throw ApiError.badRequest(`Status must be one of: ${STATUSES.join(', ')}`);
  }

  const allowed = ALLOWED_TRANSITIONS[consultation.status];
  if (!allowed.length) {
    throw ApiError.conflict(`A ${consultation.status} consultation is final and cannot change`);
  }
  if (!allowed.includes(status)) {
    throw ApiError.conflict(`A ${consultation.status} consultation cannot become ${status}`);
  }
  if (status !== 'cancelled' && !isVet && !isAdmin) {
    throw ApiError.forbidden('Only the assigned vet can move this consultation forward');
  }

  consultation.status = status;
  if (status === 'active') consultation.startedAt = new Date();
  if (status === 'completed') consultation.completedAt = new Date();

  await consultation.save();

  const recipient =
    req.user.id === consultation.owner.toString()
      ? consultation.vet.toString()
      : consultation.owner.toString();

  void notifyUser({
    userId: recipient,
    kind: 'consultation',
    title: `Consultation ${status}`,
    message: consultation.reason,
    pet: consultation.pet,
    consultation: consultation.id,
  });

  await consultation.populate(POPULATE_CONSULTATION);

  res.json({ success: true, data: presentConsultation(consultation) });
});

const updateConsultationReport = asyncHandler(async (req, res) => {
  const { report } = req.body;
  const { consultation, isVet, isAdmin } = await getVisibleConsultation(req);

  if (!isVet && !isAdmin) throw ApiError.forbidden('Only the assigned vet can write the report');
  if (!report) throw ApiError.badRequest('Report text is required');

  consultation.report = report;

  // Filing the report is what closes an in-progress consultation.
  if (consultation.status === 'active') {
    consultation.status = 'completed';
    consultation.completedAt = new Date();
  }

  await consultation.save();

  void notifyUser({
    userId: consultation.owner.toString(),
    kind: 'consultation',
    title: 'Consultation report ready',
    message: 'Your veterinarian added a report for this visit.',
    pet: consultation.pet,
    consultation: consultation.id,
  });

  await consultation.populate(POPULATE_CONSULTATION);

  res.json({ success: true, data: presentConsultation(consultation) });
});

const deleteConsultation = asyncHandler(async (req, res) => {
  const { consultation } = await getVisibleConsultation(req);

  await consultation.deleteOne();
  await ChatMessage.deleteMany({ consultation: consultation.id });

  res.json({ success: true, data: { id: req.params.id } });
});

const listMessages = asyncHandler(async (req, res) => {
  const { consultation } = await getVisibleConsultation(req);

  const messages = await ChatMessage.find({ consultation: consultation.id })
    .populate('sender', 'name role')
    .sort({ sentAt: 1 });

  res.json({ success: true, count: messages.length, data: messages });
});

const createMessage = asyncHandler(async (req, res) => {
  const { consultation } = await getVisibleConsultation(req);

  const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
  if (!body && !req.file) throw ApiError.badRequest('A message needs either text or an image');

  const payload = { consultation: consultation.id, sender: req.user.id, body };

  if (req.file) {
    const uploaded = await uploadImage(req.file, 'chat');
    payload.attachment = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      name: req.file.originalname,
      mimeType: req.file.mimetype,
    };
  }

  const message = await ChatMessage.create(payload);

  const recipient =
    req.user.id === consultation.owner.toString()
      ? consultation.vet.toString()
      : consultation.owner.toString();

  void notifyUser({
    userId: recipient,
    kind: 'consultation',
    title: 'New consultation message',
    message: body || 'Sent an attachment',
    pet: consultation.pet,
    consultation: consultation.id,
  });

  res.status(201).json({ success: true, data: message });
});

const markMessagesRead = asyncHandler(async (req, res) => {
  const { consultation } = await getVisibleConsultation(req);

  const result = await ChatMessage.updateMany(
    { consultation: consultation.id, sender: { $ne: req.user.id }, readAt: null },
    { readAt: new Date() }
  );

  res.json({ success: true, data: { updated: result.modifiedCount } });
});

module.exports = {
  listConsultations,
  getConsultation,
  createConsultation,
  updateConsultation,
  updateConsultationStatus,
  updateConsultationReport,
  deleteConsultation,
  listMessages,
  createMessage,
  markMessagesRead,
};
