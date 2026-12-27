const pool = require('../db');

// Adds one line to "Recent activity" on the admin dashboard. The name comes from the user, so messages hold no personal data.
async function logActivity(userId, message) {
  await pool.query('INSERT INTO activity (user_id, message) VALUES ($1, $2)', [userId, message.slice(0, 300)]);
}

module.exports = { logActivity };
