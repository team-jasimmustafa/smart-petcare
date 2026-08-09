const express = require('express');
const env = require('../config/env');
const { isDatabaseConnected } = require('../config/db');
const authRoutes = require('./authRoutes');
const petRoutes = require('./petRoutes');
const uploadRoutes = require('./uploadRoutes');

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

router.use('/auth', authRoutes);
router.use('/pets', petRoutes);
router.use('/uploads', uploadRoutes);

module.exports = router;
