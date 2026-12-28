const jwt = require('jsonwebtoken');
const pool = require('../db');

const SUSPENDED = 'This account is suspended. Please contact an admin.';

async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const parts = header.split(' ');

  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return res.status(401).json({ message: 'Please sign in to continue.' });
  }

  let decoded;
  try {
    decoded = jwt.verify(parts[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token. Please sign in again.' });
  }

  const result = await pool.query(
    'SELECT id, name, email, role, status FROM users WHERE id = $1',
    [decoded.id]
  );

  if (result.rows.length === 0) {
    return res.status(401).json({ message: 'Please sign in to continue.' });
  }

  const user = result.rows[0];
  if (user.status === 'suspended') {
    return res.status(401).json({ message: SUSPENDED });
  }
  req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to do this.' });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole, SUSPENDED };
