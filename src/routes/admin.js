const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { isWholeNumber } = require('../validation');
const { getSettings } = require('../services/settings');
const { logActivity } = require('../services/activity');

const router = express.Router();
const CHART_WEEKS = 8;
const REPORT_WEEKS = 12;

router.use(requireAuth, requireRole('admin'));

// One row for each of the last $1 weeks, with zeros for quiet weeks.
const WEEKS = `SELECT start, start + INTERVAL '1 week' AS finish
  FROM generate_series(date_trunc('week', LOCALTIMESTAMP) - ($1::int - 1) * INTERVAL '1 week', date_trunc('week', LOCALTIMESTAMP), INTERVAL '1 week') AS start`;

router.get('/summary', async (req, res) => {
  const [totals, pending, activity, weeks] = await Promise.all([
    pool.query(
      `SELECT (SELECT COUNT(*)::int FROM users) AS users,
              (SELECT COUNT(*)::int FROM users WHERE created_at >= date_trunc('week', LOCALTIMESTAMP)) AS new_users,
              (SELECT COUNT(*)::int FROM supermarkets WHERE status = 'active') AS supermarkets,
              (SELECT COUNT(*)::int FROM recipes WHERE status = 'approved') AS recipes,
              (SELECT COUNT(*)::int FROM recipes WHERE status = 'approved' AND created_at >= date_trunc('month', LOCALTIMESTAMP)) AS new_recipes,
              (SELECT COUNT(*)::int FROM meal_plans WHERE source <> 'manual') AS plans`
    ),
    pool.query(
      `SELECT 'supermarket' AS type, id, name || ', ' || branch AS name, created_at FROM supermarkets WHERE status = 'pending'
       UNION ALL
       SELECT 'recipe', id, title, created_at FROM recipes WHERE status = 'pending'
       ORDER BY created_at`
    ),
    pool.query(
      `SELECT a.id, u.name AS user_name, a.message, a.created_at
       FROM activity a LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC, a.id DESC LIMIT 8`
    ),
    pool.query(
      `SELECT to_char(w.start, 'YYYY-MM-DD') AS week, COUNT(mp.id)::int AS plans
       FROM (${WEEKS}) w
       LEFT JOIN meal_plans mp ON mp.source <> 'manual' AND mp.created_at >= w.start AND mp.created_at < w.finish
       GROUP BY w.start ORDER BY w.start`,
      [CHART_WEEKS]
    )
  ]);
  res.json({ totals: totals.rows[0], pending: pending.rows, activity: activity.rows, weeks: weeks.rows });
});

// A CSV with one line per week. It holds only totals, no names or emails.
router.get('/report.csv', async (req, res) => {
  const result = await pool.query(
    `SELECT to_char(w.start, 'YYYY-MM-DD') AS week_starting,
            (SELECT COUNT(*) FROM users WHERE role = 'shopper' AND created_at >= w.start AND created_at < w.finish) AS new_shoppers,
            (SELECT COUNT(*) FROM supermarkets WHERE created_at >= w.start AND created_at < w.finish) AS new_supermarkets,
            COUNT(mp.id) AS plans, COUNT(mp.id) FILTER (WHERE mp.source = 'ai') AS ai_plans,
            COALESCE(SUM(mp.shopping_total), 0)::numeric(12,2)::text AS planned_jod,
            COALESCE(AVG(mp.shopping_total), 0)::numeric(12,2)::text AS average_plan_jod
     FROM (${WEEKS}) w
     LEFT JOIN meal_plans mp ON mp.source <> 'manual' AND mp.created_at >= w.start AND mp.created_at < w.finish
     GROUP BY w.start, w.finish ORDER BY w.start`,
    [REPORT_WEEKS]
  );
  const columns = result.fields.map((field) => field.name);
  const lines = [columns, ...result.rows.map((row) => columns.map((column) => row[column]))];
  res.attachment('eatease-report.csv').type('text/csv').send(lines.map((line) => line.join(',')).join('\n') + '\n');
});

router.get('/settings', async (req, res) => {
  res.json({ settings: await getSettings() });
});

router.put('/settings', async (req, res) => {
  const body = req.body || {};
  if (typeof body.ai_enabled !== 'boolean' || typeof body.approve_supermarkets !== 'boolean') {
    return res.status(400).json({ message: 'AI plans and supermarket approval must be on or off.' });
  }
  if (!isWholeNumber(body.ai_plans_per_user, 1, 100)) {
    return res.status(400).json({ message: 'AI plans for each shopper must be a whole number between 1 and 100.' });
  }
  if (!isWholeNumber(body.ai_plans_per_day, 1, 10000)) {
    return res.status(400).json({ message: 'AI plans for the whole app must be a whole number between 1 and 10000.' });
  }
  if (!isWholeNumber(body.low_stock_level, 1, 1000)) {
    return res.status(400).json({ message: 'The low stock level must be a whole number between 1 and 1000.' });
  }
  await pool.query(
    'UPDATE app_settings SET ai_enabled = $1, approve_supermarkets = $2, ai_plans_per_user = $3, ai_plans_per_day = $4, low_stock_level = $5 WHERE id = 1',
    [body.ai_enabled, body.approve_supermarkets, body.ai_plans_per_user, body.ai_plans_per_day, body.low_stock_level]
  );
  await logActivity(req.user.id, 'changed the settings');
  res.json({ settings: await getSettings() });
});

module.exports = router;
