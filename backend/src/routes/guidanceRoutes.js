const express = require('express');
const controller = require('../controllers/guidanceController');
const { protect, authorize } = require('../middleware/auth');
const { singleImage } = require('../middleware/upload');

const router = express.Router();

router
  .route('/')
  .get(controller.listArticles)
  .post(protect, authorize('admin'), singleImage('image'), controller.createArticle);

router
  .route('/:id')
  .get(controller.getArticle)
  .patch(protect, authorize('admin'), singleImage('image'), controller.updateArticle)
  .delete(protect, authorize('admin'), controller.deleteArticle);

module.exports = router;
