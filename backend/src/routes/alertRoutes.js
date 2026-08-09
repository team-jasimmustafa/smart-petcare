const express = require('express');
const controller = require('../controllers/alertController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.route('/').get(controller.listAlerts).post(controller.createAlert);

router.post('/read-all', controller.markAllAlertsRead);

router.patch('/:id/read', controller.markAlertRead);
router.delete('/:id', controller.deleteAlert);

module.exports = router;
