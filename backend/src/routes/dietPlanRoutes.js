const express = require('express');
const controller = require('../controllers/dietPlanController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(controller.listDietPlans)
  .post(controller.createDietPlan);

router.post('/:id/activate', controller.activateDietPlan);

router
  .route('/:id')
  .get(controller.getDietPlan)
  .patch(controller.updateDietPlan)
  .delete(controller.deleteDietPlan);

module.exports = router;
