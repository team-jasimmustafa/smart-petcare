const express = require('express');
const controller = require('../controllers/consultationController');
const { protect, authorize } = require('../middleware/auth');
const { singleImage } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(controller.listConsultations)
  .post(authorize('owner'), controller.createConsultation);

router.post('/:id/messages/read', controller.markMessagesRead);

router
  .route('/:id/messages')
  .get(controller.listMessages)
  .post(singleImage('image'), controller.createMessage);

router.patch('/:id/status', controller.updateConsultationStatus);
router.patch('/:id/report', controller.updateConsultationReport);

router
  .route('/:id')
  .get(controller.getConsultation)
  .patch(controller.updateConsultation)
  .delete(authorize('admin'), controller.deleteConsultation);

module.exports = router;
