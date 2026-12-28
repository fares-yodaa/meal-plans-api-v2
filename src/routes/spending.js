const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
const RANGES = [4, 8, 12];
const FIRST_WEEK = "date_trunc('week', LOCALTIMESTAMP) - ($2::int - 1) * INTERVAL '1 week'";
const IN_RANGE = `mp.user_id = $1 AND mp.source <> 'manual' AND mp.created_at >= ${FIRST_WEEK}`;

router.get('/', requireAuth, requireRole('shopper'), async (req, res) => {
  const weeks = req.query.weeks === undefined ? 8 : Number(req.query.weeks);
  if (!RANGES.includes(weeks)) {
    return res.status(400).json({ message: 'Weeks must be 4, 8 or 12.' });
  }

  const values = [req.user.id, weeks];
  const [weekly, summary, categories, stores] = await Promise.all([
    pool.query(
      `SELECT to_char(w.start, 'YYYY-MM-DD') AS week, COUNT(mp.id)::int AS plans,
              COALESCE(SUM(mp.shopping_total), 0) AS planned, COALESCE(SUM(mp.budget), 0) AS budget
       FROM generate_series(${FIRST_WEEK}, date_trunc('week', LOCALTIMESTAMP), INTERVAL '1 week') AS w(start)
       LEFT JOIN meal_plans mp ON mp.user_id = $1 AND mp.source <> 'manual'
        AND mp.created_at >= w.start AND mp.created_at < w.start + INTERVAL '1 week'
       GROUP BY w.start
       ORDER BY w.start`,
      values
    ),
    pool.query(
      `SELECT COUNT(*)::int AS plans, COALESCE(SUM(mp.shopping_total), 0) AS planned,
              COALESCE(SUM(mp.budget), 0) AS budget, COALESCE(SUM(mp.kitchen_saving), 0) AS kitchen_saving
       FROM meal_plans mp WHERE ${IN_RANGE}`,
      values
    ),
    pool.query(
      `SELECT s.category AS label, SUM(s.line_cost) AS planned
       FROM shopping_items s
       JOIN meal_plans mp ON mp.id = s.plan_id
       WHERE ${IN_RANGE}
       GROUP BY s.category
       ORDER BY planned DESC`,
      values
    ),
    pool.query(
      `SELECT s.name AS label, SUM(si.line_cost) AS planned
       FROM shopping_items si
       JOIN meal_plans mp ON mp.id = si.plan_id
       JOIN supermarkets s ON s.id = si.supermarket_id
       WHERE ${IN_RANGE}
       GROUP BY s.id
       ORDER BY planned DESC`,
      values
    )
  ]);
  res.json({ weeks: weekly.rows, summary: summary.rows[0], categories: categories.rows, supermarkets: stores.rows });
});

module.exports = router;
