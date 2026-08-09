const express = require('express');
const controller = require('../controllers/uploadController');
const { protect, authorize } = require('../middleware/auth');
const { singleImage } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router.post('/:scope', singleImage('image'), controller.uploadStandaloneImage);

// Nothing ties a bare publicId back to a user, so an unrestricted delete would let any
// signed-in account wipe anyone's image. Documents already clean up their own assets.
router.delete('/', authorize('admin'), controller.destroyImage);

module.exports = router;
