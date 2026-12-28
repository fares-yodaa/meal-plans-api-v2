const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { checkIds } = require('../validation');
const { logActivity } = require('../services/activity');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/', async (req, res) => {
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.status, u.city, u.created_at, COUNT(mp.id)::int AS plan_count
     FROM users u
     LEFT JOIN meal_plans mp ON mp.user_id = u.id
     GROUP BY u.id
     ORDER BY u.id`
  );
  res.json({ users: result.rows });
});

// Suspends or reactivates an account, or changes its role.
router.patch('/:id', checkIds('id'), async (req, res) => {
  const id = Number(req.params.id);
  const { role, status } = req.body || {};

  if (role === undefined && status === undefined) {
    return res.status(400).json({ message: 'Choose a role or a status.' });
  }
  if (role !== undefined && !['shopper', 'supermarket', 'admin'].includes(role)) {
    return res.status(400).json({ message: 'Role must be shopper, supermarket or admin.' });
  }
  if (status !== undefined && !['active', 'suspended'].includes(status)) {
    return res.status(400).json({ message: 'Status must be active or suspended.' });
  }
  if (id === req.user.id) {
    return res.status(400).json({ message: 'You cannot change your own role or status.' });
  }
  if (role === 'supermarket') {
    const store = await pool.query('SELECT 1 FROM supermarkets WHERE owner_id = $1', [id]);
    if (store.rows.length === 0) {
      return res.status(400).json({ message: 'This person has no supermarket yet. Add one on the Supermarkets page with their email.' });
    }
  }

  const result = await pool.query(
    `UPDATE users SET role = COALESCE($1, role), status = COALESCE($2, status) WHERE id = $3
     RETURNING id, name, email, role, status`,
    [role ?? null, status ?? null, id]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'User not found.' });
  }
  if (status) {
    await logActivity(req.user.id, status === 'suspended' ? 'suspended an account' : 'reactivated an account');
  }
  if (role) {
    await logActivity(req.user.id, `changed an account to ${role}`);
  }
  res.json({ user: result.rows[0] });
});

router.delete('/:id', checkIds('id'), async (req, res) => {
  const id = Number(req.params.id);

  if (id === req.user.id) {
    return res.status(400).json({ message: 'You cannot delete your own account.' });
  }

  const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);

  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'User not found.' });
  }

  res.json({ deleted: true });
});

module.exports = router;
