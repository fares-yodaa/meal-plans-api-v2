const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { isConfigured } = require('../services/aiModel');
const { limits, remainingPlans } = require('../services/aiLimit');

const router = express.Router();

router.get('/status', requireAuth, requireRole('shopper'), async (req, res) => {
  res.json({ available: isConfigured(), limit: limits().perUser, remaining: await remainingPlans(req.user.id) });
});

module.exports = router;
