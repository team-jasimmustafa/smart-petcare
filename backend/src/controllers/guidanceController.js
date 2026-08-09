const GuidanceArticle = require('../models/GuidanceArticle');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { uploadImage, deleteImage } = require('../services/imageService');

const EDITABLE_FIELDS = ['category', 'title', 'summary', 'body', 'emergency'];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Multipart requests send repeated species as a single comma separated string. */
function normalizeSpecies(value) {
  if (Array.isArray(value)) return value;
  return String(value)
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

async function findArticle(id) {
  const article = await GuidanceArticle.findById(id);
  if (!article) throw ApiError.notFound('Guidance article not found');
  return article;
}

const listArticles = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.category) filter.category = req.query.category;
  if (req.query.species) filter.species = req.query.species;
  if (req.query.emergency === 'true') filter.emergency = true;

  if (req.query.q) {
    const pattern = new RegExp(escapeRegex(req.query.q), 'i');
    filter.$or = [{ title: pattern }, { summary: pattern }];
  }

  const articles = await GuidanceArticle.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, count: articles.length, data: articles });
});

const getArticle = asyncHandler(async (req, res) => {
  const article = await findArticle(req.params.id);
  res.json({ success: true, data: article });
});

const createArticle = asyncHandler(async (req, res) => {
  const payload = {};
  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) payload[field] = req.body[field];
  });
  if (req.body.species !== undefined) payload.species = normalizeSpecies(req.body.species);

  if (req.file) payload.image = await uploadImage(req.file, 'guidance');

  const article = await GuidanceArticle.create(payload);
  res.status(201).json({ success: true, data: article });
});

const updateArticle = asyncHandler(async (req, res) => {
  const article = await findArticle(req.params.id);

  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) article[field] = req.body[field];
  });
  if (req.body.species !== undefined) article.species = normalizeSpecies(req.body.species);

  const previous = article.image?.publicId;
  if (req.file) article.image = await uploadImage(req.file, 'guidance');

  await article.save();
  if (req.file) await deleteImage(previous);

  res.json({ success: true, data: article });
});

const deleteArticle = asyncHandler(async (req, res) => {
  const article = await findArticle(req.params.id);

  await article.deleteOne();
  await deleteImage(article.image?.publicId);

  res.json({ success: true, data: { id: req.params.id } });
});

module.exports = { listArticles, getArticle, createArticle, updateArticle, deleteArticle };
