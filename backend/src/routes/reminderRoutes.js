const express = require('express');
const controller = require('../controllers/reminderController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(controller.listReminders)
  .post(controller.createReminder);

router.post('/:id/complete', controller.completeReminder);

router
  .route('/:id')
  .get(controller.getReminder)
  .patch(controller.updateReminder)
  .delete(controller.deleteReminder);

module.exports = router;
