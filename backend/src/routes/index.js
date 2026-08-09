const express = require('express');
const env = require('../config/env');
const { isDatabaseConnected } = require('../config/db');

const router = express.Router();

router.get('/health', (req, res) => {
  const database = isDatabaseConnected() ? 'connected' : 'disconnected';
  const healthy = database === 'connected';

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    service: 'smart-petcare-api',
    database,
    cloudinary: env.cloudinary.enabled ? 'configured' : 'not configured',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', require('./authRoutes'));
router.use('/vets', require('./vetRoutes'));
router.use('/pets', require('./petRoutes'));
router.use('/uploads', require('./uploadRoutes'));

router.use('/reminders', require('./reminderRoutes'));
router.use('/vaccinations', require('./vaccinationRoutes'));
router.use('/diet-plans', require('./dietPlanRoutes'));
router.use('/tracking', require('./trackingRoutes'));
router.use('/symptom-checks', require('./symptomRoutes'));

router.use('/consultations', require('./consultationRoutes'));
router.use('/payments', require('./paymentRoutes'));

router.use('/alerts', require('./alertRoutes'));
router.use('/notifications', require('./notificationRoutes'));
router.use('/guidance', require('./guidanceRoutes'));

router.use('/admin', require('./adminRoutes'));

module.exports = router;
