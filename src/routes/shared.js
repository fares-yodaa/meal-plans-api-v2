const express = require('express');
const pool = require('../db');

const router = express.Router();

// A shared shopping list, open to anyone with the link. It holds nothing about the shopper or their answers.
router.get('/:token', async (req, res) => {
  const plan = (await pool.query('SELECT id, name, shopping_total FROM meal_plans WHERE share_token = $1', [req.params.token])).rows[0];
  if (!plan) {
    return res.status(404).json({ message: 'This shopping list is not shared any more.' });
  }
  const items = await pool.query(
    `SELECT si.id, si.product_name, si.category, si.pack_label, si.packs, si.line_cost, si.checked, s.name AS supermarket_name
     FROM shopping_items si
     LEFT JOIN supermarkets s ON s.id = si.supermarket_id
     WHERE si.plan_id = $1
     ORDER BY si.category, si.product_name, si.id`,
    [plan.id]
  );
  res.json({ name: plan.name, total: plan.shopping_total, items: items.rows });
});

module.exports = router;
