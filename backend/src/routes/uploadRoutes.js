const express = require('express');
const controller = require('../controllers/uploadController');
const { protect } = require('../middleware/auth');
const { singleImage } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router.post('/:scope', singleImage('image'), controller.uploadStandaloneImage);
router.delete('/', controller.destroyImage);

module.exports = router;
