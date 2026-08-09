const express = require('express');
const controller = require('../controllers/petController');
const { protect } = require('../middleware/auth');
const { singleImage } = require('../middleware/upload');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .get(controller.listPets)
  .post(singleImage('image'), controller.createPet);

router
  .route('/:id')
  .get(controller.getPet)
  .patch(singleImage('image'), controller.updatePet)
  .delete(controller.deletePet);

router.post('/:id/image', singleImage('image'), controller.uploadPetImage);

module.exports = router;
