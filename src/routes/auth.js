const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const pool = require('../db');
const { isText } = require('../validation');
const { requireAuth, requireRole, SUSPENDED } = require('../middleware/auth');
const HttpError = require('../httpError');
const { ACCOUNT_COLUMNS } = require('../account');
const { getSettings } = require('../services/settings');
const { logActivity } = require('../services/activity');

const router = express.Router();

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  message: { message: 'Too many failed attempts. Please wait 15 minutes and try again.' }
});

const MIN_PASSWORD = 6;

function validPassword(password) {
  return typeof password === 'string' && password.length >= MIN_PASSWORD;
}

async function checkPassword(userId, password) {
  const result = await pool.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
  if (typeof password !== 'string' || !(await bcrypt.compare(password, result.rows[0].password_hash))) {
    throw new HttpError(403, 'Your current password is not correct.', { field: 'current_password' });
  }
}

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
  if (!validPassword(password)) {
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
        'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING ' + ACCOUNT_COLUMNS,
        [name.trim(), email.trim().toLowerCase(), passwordHash, role]
      );
      if (role === 'supermarket') {
        const { approve_supermarkets: needsApproval } = await getSettings(client);
        await client.query(
          'INSERT INTO supermarkets (owner_id, name, branch, city, status) VALUES ($1, $2, $3, $4, $5)',
          [result.rows[0].id, store.name.trim(), store.branch.trim(), store.city.trim(), needsApproval ? 'pending' : 'active']
        );
      }
      return result.rows[0];
    });
    await logActivity(user.id, role === 'supermarket' ? `registered ${store.name.trim()}` : 'joined as a shopper');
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
    `SELECT ${ACCOUNT_COLUMNS}, status, password_hash FROM users WHERE email = $1`,
    [email.trim().toLowerCase()]
  );
  const row = result.rows[0];

  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    return res.status(401).json({ message: 'Incorrect email or password.' });
  }

  if (row.status === 'suspended') {
    return res.status(403).json({ message: SUSPENDED });
  }

  const { password_hash: hash, status, ...user } = row;
  res.status(200).json({ token: createToken(user), user });
});

router.get('/me', requireAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT ${ACCOUNT_COLUMNS} FROM users WHERE id = $1`,
    [req.user.id]
  );

  if (result.rows.length === 0) {
    return res.status(401).json({ message: 'Please sign in to continue.' });
  }

  res.json({ user: result.rows[0] });
});

// Changes only the fields that are sent. A new email needs the current password, because it is used to sign in.
router.patch('/me', requireAuth, loginLimit, async (req, res) => {
  const { name, email, phone, city, current_password: currentPassword } = req.body || {};

  if (name !== undefined && !validName(name)) {
    return res.status(400).json({ message: 'Name is required and must be 100 characters or fewer.' });
  }
  if (email !== undefined && !validEmail(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }
  if (phone && !(typeof phone === 'string' && /^[0-9+() -]{6,30}$/.test(phone.trim()))) {
    return res.status(400).json({ message: 'Phone must be 6 to 30 characters, using numbers, spaces and + ( ) -.' });
  }
  if (city && !isText(city, 2, 60)) {
    return res.status(400).json({ message: 'City must be between 2 and 60 characters.' });
  }

  const newEmail = email?.trim().toLowerCase();
  if (newEmail && newEmail !== req.user.email) {
    await checkPassword(req.user.id, currentPassword);
  }

  const optional = (value) => (value === undefined ? undefined : (value || '').trim() || null);
  const changes = Object.entries({ name: name?.trim(), email: newEmail, phone: optional(phone), city: optional(city) })
    .filter(([, value]) => value !== undefined);
  if (changes.length === 0) {
    return res.status(400).json({ message: 'There is nothing to change.' });
  }

  try {
    const result = await pool.query(
      `UPDATE users SET ${changes.map(([column], index) => `${column} = $${index + 2}`).join(', ')} WHERE id = $1 RETURNING ${ACCOUNT_COLUMNS}`,
      [req.user.id, ...changes.map(([, value]) => value)]
    );
    res.json({ user: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    throw error;
  }
});

router.put('/password', requireAuth, loginLimit, async (req, res) => {
  const { current_password: currentPassword, new_password: newPassword } = req.body || {};
  if (!validPassword(newPassword)) {
    return res.status(400).json({ message: `New password must be at least ${MIN_PASSWORD} characters.` });
  }
  await checkPassword(req.user.id, currentPassword);
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await bcrypt.hash(newPassword, 10), req.user.id]);
  res.json({ changed: true });
});

// Only shoppers can delete their own account. Supermarkets and admins ask another admin.
router.delete('/me', requireAuth, requireRole('shopper'), loginLimit, async (req, res) => {
  await checkPassword(req.user.id, req.body?.current_password);
  await pool.query('DELETE FROM users WHERE id = $1', [req.user.id]);
  res.json({ deleted: true });
});

module.exports = router;
