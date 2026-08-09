const express = require('express');
const controller = require('../controllers/trackingController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(controller.listEntries)
  .post(controller.createEntry);

router.get('/summary', controller.getSummary);

router
  .route('/:id')
  .get(controller.getEntry)
  .patch(controller.updateEntry)
  .delete(controller.deleteEntry);

module.exports = router;
