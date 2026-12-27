const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, requireRole('shopper'), async (req, res) => {
  const result = await pool.query('SELECT answers FROM shopper_preferences WHERE user_id = $1', [req.user.id]);
  res.json({ answers: result.rows[0]?.answers || null });
});

module.exports = router;
