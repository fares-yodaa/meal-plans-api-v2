const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { checkIds } = require('../validation');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const result = await pool.query(
    `SELECT s.id, s.name, s.branch, s.city, s.status, s.created_at,
            COUNT(p.id)::int AS product_count,
            COUNT(p.id) FILTER (WHERE p.stock > 0)::int AS in_stock_count
     FROM supermarkets s
     LEFT JOIN products p ON p.supermarket_id = s.id
     WHERE $1 OR s.status = 'active'
     GROUP BY s.id
     ORDER BY s.name`,
    [isAdmin]
  );
  res.json({ supermarkets: result.rows });
});

router.patch('/:id', requireRole('admin'), checkIds('id'), async (req, res) => {
  const { status } = req.body || {};
  if (!['active', 'suspended'].includes(status)) {
    return res.status(400).json({ message: 'Status must be active or suspended.' });
  }

  const result = await pool.query(
    'UPDATE supermarkets SET status = $1 WHERE id = $2 RETURNING id, name, branch, city, status',
    [status, Number(req.params.id)]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Supermarket not found.' });
  }
  res.json({ supermarket: result.rows[0] });
});

module.exports = router;
