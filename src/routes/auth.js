const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit').default;
const pool = require('../db');
const { isText } = require('../validation');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  message: { message: 'Too many failed attempts. Please wait 15 minutes and try again.' }
});

function validName(name) {
  return typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 100;
}

function validEmail(email) {
  return typeof email === 'string' && email.trim().length <= 255 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function createToken(user) {
  return jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '1d' });
}

router.post('/register', async (req, res) => {
  const { name, email, password, role = 'shopper', store } = req.body || {};

  if (!validName(name)) {
    return res.status(400).json({ message: 'Name is required and must be 100 characters or fewer.' });
  }
  if (!validEmail(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }
  if (typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters.' });
  }
  if (!['shopper', 'supermarket'].includes(role)) {
    return res.status(400).json({ message: 'Account type must be shopper or supermarket.' });
  }
  if (role === 'supermarket' && !(store && isText(store.name, 2, 80) && isText(store.branch, 2, 80) && isText(store.city, 2, 60))) {
    return res.status(400).json({ message: 'Please enter the supermarket name, branch and city.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  try {
    const user = await pool.transaction(async (client) => {
      const result = await client.query(
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
        [name.trim(), email.trim().toLowerCase(), passwordHash, role]
      );
      if (role === 'supermarket') {
        await client.query(
          'INSERT INTO supermarkets (owner_id, name, branch, city) VALUES ($1, $2, $3, $4)',
          [result.rows[0].id, store.name.trim(), store.branch.trim(), store.city.trim()]
        );
      }
      return result.rows[0];
    });
    res.status(201).json({ token: createToken(user), user });
  } catch (error) {
    if (error.code === '23505') {
      const message = error.table === 'supermarkets'
        ? 'This supermarket branch is already registered.'
        : 'An account with this email already exists.';
      return res.status(409).json({ message });
    }
    throw error;
  }
});

router.post('/login', loginLimit, async (req, res) => {
  const { email, password } = req.body || {};

  if (!validEmail(email) || typeof password !== 'string' || password.length === 0) {
    return res.status(400).json({ message: 'Please enter a valid email address and password.' });
  }

  const result = await pool.query(
    'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
    [email.trim().toLowerCase()]
  );
  const row = result.rows[0];

  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    return res.status(401).json({ message: 'Incorrect email or password.' });
  }

  const user = { id: row.id, name: row.name, email: row.email, role: row.role };
  res.status(200).json({ token: createToken(user), user });
});

router.get('/me', requireAuth, async (req, res) => {
  const result = await pool.query(
    'SELECT id, name, email, role FROM users WHERE id = $1',
    [req.user.id]
  );

  if (result.rows.length === 0) {
    return res.status(401).json({ message: 'Please sign in to continue.' });
  }

  res.json({ user: result.rows[0] });
});

router.patch('/me', requireAuth, async (req, res) => {
  const { name } = req.body || {};

  if (!validName(name)) {
    return res.status(400).json({ message: 'Name is required and must be 100 characters or fewer.' });
  }

  const result = await pool.query(
    'UPDATE users SET name = $1 WHERE id = $2 RETURNING id, name, email, role',
    [name.trim(), req.user.id]
  );

  if (result.rows.length === 0) {
    return res.status(401).json({ message: 'Please sign in to continue.' });
  }

  res.json({ user: result.rows[0] });
});

module.exports = router;
