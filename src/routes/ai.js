const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { isConfigured } = require('../services/aiModel');
const { getSettings } = require('../services/settings');
const { remainingPlans } = require('../services/aiLimit');

const router = express.Router();

router.get('/status', requireAuth, requireRole('shopper'), async (req, res) => {
  const settings = await getSettings();
  res.json({
    available: isConfigured() && settings.ai_enabled,
    limit: settings.ai_plans_per_user,
    remaining: await remainingPlans(req.user.id)
  });
});

module.exports = router;
