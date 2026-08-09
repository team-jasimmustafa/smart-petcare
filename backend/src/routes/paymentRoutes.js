const express = require('express');
const controller = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.route('/').get(controller.listPayments).post(controller.createPayment);

router.patch('/:id/status', controller.updatePaymentStatus);
router.post('/:id/refund', authorize('admin'), controller.refundPayment);

router.route('/:id').get(controller.getPayment);

module.exports = router;
