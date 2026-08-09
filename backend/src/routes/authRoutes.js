const express = require('express');
const controller = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { singleImage } = require('../middleware/upload');

const router = express.Router();

router.post('/register', controller.register);
router.post('/login', controller.login);

router.post('/forgot-password', controller.forgotPassword);
router.post('/verify-reset-code', controller.verifyResetCode);
router.post('/reset-password', controller.resetPassword);
router.post('/change-password', protect, controller.changePassword);

router.get('/me', protect, controller.me);
router.patch('/me', protect, controller.updateProfile);
router.post('/me/avatar', protect, singleImage('image'), controller.uploadAvatar);

module.exports = router;
