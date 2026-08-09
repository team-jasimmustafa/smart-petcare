const express = require('express');
const controller = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { singleImage } = require('../middleware/upload');

const router = express.Router();

router.post('/register', controller.register);
router.post('/login', controller.login);
router.get('/me', protect, controller.me);
router.patch('/me', protect, controller.updateProfile);
router.post('/me/avatar', protect, singleImage('image'), controller.uploadAvatar);

module.exports = router;
