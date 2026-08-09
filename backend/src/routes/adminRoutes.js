const express = require('express');
const controller = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/stats', controller.getStats);

router.get('/vet-approvals', controller.listVetApprovals);
router.patch('/vet-approvals/:id', controller.decideVetApproval);

router.route('/settings').get(controller.getSettings).patch(controller.updateSettings);

router.get('/users', controller.listUsers);
router.get('/users/:id', controller.getUser);
router.patch('/users/:id/status', controller.updateUserStatus);

module.exports = router;
