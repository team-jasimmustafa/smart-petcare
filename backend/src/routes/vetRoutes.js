const express = require('express');
const controller = require('../controllers/vetController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/specialties', controller.listSpecialties);
router.get('/', controller.listVets);
router.get('/:id', controller.getVet);

module.exports = router;
