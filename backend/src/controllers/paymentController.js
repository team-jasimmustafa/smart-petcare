const Consultation = require('../models/Consultation');
const Payment = require('../models/Payment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyUser } = require('../services/notify');

const STATUSES = ['pending', 'paid', 'failed', 'cancelled', 'refunded'];

async function getVisiblePayment(req) {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw ApiError.notFound('Payment not found');

  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && payment.user.toString() !== req.user.id) {
    throw ApiError.forbidden('This payment belongs to another user');
  }

  return { payment, isAdmin };
}

/** A consultation may only ever have one settled payment against it. */
async function assertConsultationUnpaid(consultationId, exceptPaymentId) {
  if (!consultationId) return;

  const filter = { consultation: consultationId, status: 'paid' };
  if (exceptPaymentId) filter._id = { $ne: exceptPaymentId };

  const settled = await Payment.exists(filter);
  if (settled) throw ApiError.conflict('This consultation has already been paid');
}

async function notifyPaymentChange(payment) {
  const amount = ((payment.amountCents || 0) / 100).toFixed(0);
  void notifyUser({
    userId: payment.user.toString(),
    kind: 'payment',
    title: `Payment ${payment.status}`,
    message: `PKR ${amount} · ${payment.methodLabel}`,
    consultation: payment.consultation,
    payment: payment.id,
  });

  if (payment.consultation && payment.status === 'paid') {
    const consultation = await Consultation.findById(payment.consultation).select('vet');
    if (consultation?.vet) {
      void notifyUser({
        userId: consultation.vet.toString(),
        kind: 'payment',
        title: 'Consultation payment received',
        message: `PKR ${amount} · ${payment.methodLabel}`,
        consultation: payment.consultation,
        payment: payment.id,
      });
    }
  }
}

const listPayments = asyncHandler(async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const filter = isAdmin ? {} : { user: req.user.id };

  if (isAdmin && req.query.user) filter.user = req.query.user;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.consultation) filter.consultation = req.query.consultation;

  const payments = await Payment.find(filter).sort({ createdAt: -1 });

  res.json({ success: true, count: payments.length, data: payments });
});

const getPayment = asyncHandler(async (req, res) => {
  const { payment } = await getVisiblePayment(req);
  res.json({ success: true, data: payment });
});

const createPayment = asyncHandler(async (req, res) => {
  const { consultation, amountCents, currency, methodLabel, status } = req.body;
  const isAdmin = req.user.role === 'admin';

  if (amountCents === undefined || amountCents === null) {
    throw ApiError.badRequest('Amount is required');
  }
  if (!methodLabel) throw ApiError.badRequest('Payment method is required');
  if (status !== undefined && !STATUSES.includes(status)) {
    throw ApiError.badRequest(`Status must be one of: ${STATUSES.join(', ')}`);
  }

  if (consultation) {
    const linked = await Consultation.findById(consultation);
    if (!linked) throw ApiError.notFound('Consultation not found');
    if (!isAdmin && linked.owner.toString() !== req.user.id) {
      throw ApiError.forbidden('You can only pay for your own consultations');
    }
    await assertConsultationUnpaid(consultation);
  }

  const payment = await Payment.create({
    user: isAdmin && req.body.user ? req.body.user : req.user.id,
    consultation,
    amountCents,
    currency,
    methodLabel,
    status: isAdmin && status ? status : 'pending',
  });

  if (payment.status !== 'pending') await notifyPaymentChange(payment);

  res.status(201).json({ success: true, data: payment });
});

const updatePaymentStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const { payment, isAdmin } = await getVisiblePayment(req);

  if (!status || !STATUSES.includes(status)) {
    throw ApiError.badRequest(`Status must be one of: ${STATUSES.join(', ')}`);
  }

  if (!isAdmin) {
    // Owners may cancel or confirm (mark paid) their own pending payment.
    // A real gateway would set `paid` via webhook; until then this is the client confirm step.
    if (status !== 'cancelled' && status !== 'paid') {
      throw ApiError.forbidden('You can only cancel or confirm your own pending payment');
    }
    if (payment.status !== 'pending') {
      throw ApiError.conflict(`A ${payment.status} payment can no longer be updated`);
    }
  }

  if (status === 'refunded' && payment.status !== 'paid') {
    throw ApiError.conflict('Only a paid payment can be refunded');
  }
  if (status === 'paid') await assertConsultationUnpaid(payment.consultation, payment.id);

  payment.status = status;
  await payment.save();
  await notifyPaymentChange(payment);

  res.json({ success: true, data: payment });
});

const refundPayment = asyncHandler(async (req, res) => {
  const { payment } = await getVisiblePayment(req);

  if (payment.status !== 'paid') throw ApiError.conflict('Only a paid payment can be refunded');

  payment.status = 'refunded';
  await payment.save();
  await notifyPaymentChange(payment);

  res.json({ success: true, data: payment });
});

module.exports = {
  listPayments,
  getPayment,
  createPayment,
  updatePaymentStatus,
  refundPayment,
};
