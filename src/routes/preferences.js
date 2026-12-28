const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const { readAnswers } = require('../answers');
const { savePreferences } = require('../services/preferences');

const router = express.Router();

router.get('/', requireAuth, requireRole('shopper'), async (req, res) => {
  const result = await pool.query('SELECT answers FROM shopper_preferences WHERE user_id = $1', [req.user.id]);
  res.json({ answers: result.rows[0]?.answers || null });
});

// Used until the shopper answers the questions for the first time.
const DEFAULTS = { people: 2, budget: 40, days: 7, meals_per_day: 2, diet: 'none', supermarket_id: null };

// Saves the defaults from the profile page. Answers that are not sent keep their last value.
router.put('/', requireAuth, requireRole('shopper'), async (req, res) => {
  const saved = await pool.query('SELECT answers FROM shopper_preferences WHERE user_id = $1', [req.user.id]);
  const { error, answers } = readAnswers({ ...DEFAULTS, ...saved.rows[0]?.answers, ...req.body });
  if (error) {
    return res.status(400).json({ message: error });
  }
  await savePreferences(req.user.id, answers);
  res.json({ answers });
});

module.exports = router;
