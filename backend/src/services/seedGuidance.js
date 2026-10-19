const GuidanceArticle = require('../models/GuidanceArticle');
const { DEFAULT_GUIDANCE } = require('../data/defaultGuidance');

/**
 * If the database has no care articles, publish the bundled first-aid / care set
 * so Offline Guidance is never an empty list on a fresh deploy.
 */
async function ensureDefaultGuidance() {
  const count = await GuidanceArticle.countDocuments();
  if (count > 0) return 0;
  const created = await GuidanceArticle.insertMany(DEFAULT_GUIDANCE);
  console.log(`Seeded ${created.length} default guidance articles`);
  return created.length;
}

module.exports = { ensureDefaultGuidance };
