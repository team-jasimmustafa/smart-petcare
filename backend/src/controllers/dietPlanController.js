const DietPlan = require('../models/DietPlan');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { getAccessiblePet, ownedPetIds } = require('../utils/access');

const EDITABLE_FIELDS = ['title', 'dailyCalories', 'waterMl', 'items', 'active'];

async function petScopedFilter(req) {
  if (req.query.pet) {
    const { pet } = await getAccessiblePet(req, req.query.pet);
    return { pet: pet._id };
  }
  if (req.user.role === 'owner') {
    return { pet: { $in: await ownedPetIds(req.user.id) } };
  }
  return {};
}

async function findPlanForRequest(req, { write = false } = {}) {
  const plan = await DietPlan.findById(req.params.id);
  if (!plan) throw ApiError.notFound('Diet plan not found');

  await getAccessiblePet(req, plan.pet, { write });
  return plan;
}

async function deactivateOtherPlans(plan) {
  await DietPlan.updateMany(
    { pet: plan.pet, _id: { $ne: plan._id }, active: true },
    { $set: { active: false } }
  );
}

const listDietPlans = asyncHandler(async (req, res) => {
  const filter = await petScopedFilter(req);
  if (req.query.active !== undefined) filter.active = req.query.active === 'true';

  const plans = await DietPlan.find(filter).sort({ createdAt: -1 });
  res.json({ success: true, count: plans.length, data: plans });
});

const getDietPlan = asyncHandler(async (req, res) => {
  const plan = await findPlanForRequest(req);
  res.json({ success: true, data: plan });
});

const createDietPlan = asyncHandler(async (req, res) => {
  if (!req.body.pet) throw ApiError.badRequest('Pet is required');

  const { pet } = await getAccessiblePet(req, req.body.pet, { write: true });

  const payload = { pet: pet._id };
  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) payload[field] = req.body[field];
  });

  const plan = await DietPlan.create(payload);
  if (plan.active) await deactivateOtherPlans(plan);

  res.status(201).json({ success: true, data: plan });
});

const updateDietPlan = asyncHandler(async (req, res) => {
  const plan = await findPlanForRequest(req, { write: true });

  EDITABLE_FIELDS.forEach((field) => {
    if (req.body[field] !== undefined) plan[field] = req.body[field];
  });

  await plan.save();
  if (plan.active) await deactivateOtherPlans(plan);

  res.json({ success: true, data: plan });
});

const activateDietPlan = asyncHandler(async (req, res) => {
  const plan = await findPlanForRequest(req, { write: true });

  plan.active = true;
  await plan.save();
  await deactivateOtherPlans(plan);

  res.json({ success: true, data: plan });
});

const deleteDietPlan = asyncHandler(async (req, res) => {
  const plan = await findPlanForRequest(req, { write: true });

  await plan.deleteOne();
  res.json({ success: true, data: { id: req.params.id } });
});

module.exports = {
  listDietPlans,
  getDietPlan,
  createDietPlan,
  updateDietPlan,
  activateDietPlan,
  deleteDietPlan,
};
