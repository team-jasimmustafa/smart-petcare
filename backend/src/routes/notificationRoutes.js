const express = require('express');
const controller = require('../controllers/notificationController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router
  .route('/preferences')
  .get(controller.getPreferences)
  .patch(controller.updatePreferences);

router.get('/unread-count', controller.getUnreadCount);
router.post('/read-all', controller.markAllNotificationsRead);

router
  .route('/')
  .get(controller.listNotifications)
  .post(authorize('admin'), controller.createNotification);

router.patch('/:id/read', controller.markNotificationRead);
router.delete('/:id', controller.deleteNotification);

module.exports = router;
