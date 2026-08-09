const express = require('express');
const controller = require('../controllers/vaccinationController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(controller.listVaccinations)
  .post(controller.createVaccination);

router.get('/due', controller.listDueVaccinations);

router
  .route('/:id')
  .get(controller.getVaccination)
  .patch(controller.updateVaccination)
  .delete(controller.deleteVaccination);

module.exports = router;
