const express = require('express');
const controller = require('../controllers/symptomController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(controller.listSymptomChecks)
  .post(controller.createSymptomCheck);

router
  .route('/:id')
  .get(controller.getSymptomCheck)
  .delete(controller.deleteSymptomCheck);

module.exports = router;
