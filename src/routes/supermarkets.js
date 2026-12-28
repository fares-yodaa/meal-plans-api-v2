const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { checkIds, isText } = require('../validation');
const HttpError = require('../httpError');
const { logActivity } = require('../services/activity');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  const result = await pool.query(
    `SELECT s.id, s.name, s.branch, s.city, s.status, s.address, s.phone, s.opening_hours, s.description, s.created_at,
            CASE WHEN $1 THEN u.email END AS owner_email,
            COUNT(p.id)::int AS product_count,
            COUNT(p.id) FILTER (WHERE p.stock > 0)::int AS in_stock_count
     FROM supermarkets s
     LEFT JOIN products p ON p.supermarket_id = s.id
     LEFT JOIN users u ON u.id = s.owner_id
     WHERE $1 OR s.status = 'active'
     GROUP BY s.id, u.email
     ORDER BY s.name`,
    [isAdmin]
  );
  res.json({ supermarkets: result.rows });
});

// Adds an approved supermarket. With an owner email, that shopper account becomes the supermarket's account.
router.post('/', requireRole('admin'), async (req, res) => {
  const { name, branch, city, owner_email: ownerEmail } = req.body || {};
  if (!isText(name, 2, 80) || !isText(branch, 2, 80) || !isText(city, 2, 60)) {
    return res.status(400).json({ message: 'Please enter the supermarket name, branch and city.' });
  }
  if (ownerEmail && typeof ownerEmail !== 'string') {
    return res.status(400).json({ message: 'Please enter a valid owner email.' });
  }

  const supermarket = await pool.transaction(async (client) => {
    let ownerId = null;
    if (ownerEmail?.trim()) {
      const owner = (await client.query('SELECT id, role FROM users WHERE email = $1', [ownerEmail.trim().toLowerCase()])).rows[0];
      if (!owner) {
        throw new HttpError(404, 'There is no account with this owner email.');
      }
      if (owner.role === 'admin') {
        throw new HttpError(400, 'An admin account cannot own a supermarket.');
      }
      ownerId = owner.id;
      await client.query("UPDATE users SET role = 'supermarket' WHERE id = $1", [ownerId]);
    }
    const result = await client.query(
      "INSERT INTO supermarkets (owner_id, name, branch, city, status) VALUES ($1, $2, $3, $4, 'active') RETURNING id, name, branch, city, status",
      [ownerId, name.trim(), branch.trim(), city.trim()]
    );
    return result.rows[0];
  }).catch((error) => {
    if (error.code === '23505') {
      throw new HttpError(409, error.constraint === 'supermarkets_owner_id_key' ? 'This account already has a supermarket.' : 'This supermarket branch is already registered.');
    }
    throw error;
  });
  await logActivity(req.user.id, `added ${supermarket.name}`);
  res.status(201).json({ supermarket });
});

const STATUS_WORDS = { active: 'approved', suspended: 'suspended', rejected: 'rejected' };

router.patch('/:id', requireRole('admin'), checkIds('id'), async (req, res) => {
  const { status } = req.body || {};
  if (!Object.hasOwn(STATUS_WORDS, status)) {
    return res.status(400).json({ message: 'Status must be active, suspended or rejected.' });
  }

  const result = await pool.query(
    "UPDATE supermarkets SET status = $1 WHERE id = $2 AND ($1 <> 'rejected' OR status = 'pending') RETURNING id, name, branch, city, status",
    [status, Number(req.params.id)]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ message: status === 'rejected' ? 'Only a supermarket that is waiting for approval can be rejected.' : 'Supermarket not found.' });
  }
  await logActivity(req.user.id, `${STATUS_WORDS[status]} ${result.rows[0].name}`);
  res.json({ supermarket: result.rows[0] });
});

module.exports = router;
