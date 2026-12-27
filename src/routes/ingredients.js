const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT id, name, category, unit, allergens FROM ingredients ORDER BY category, name');
  res.json({ ingredients: result.rows });
});

module.exports = router;
