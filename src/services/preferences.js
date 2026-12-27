const pool = require('../db');

async function savePreferences(userId, answers) {
  await pool.query(
    `INSERT INTO shopper_preferences (user_id, answers) VALUES ($1, $2)
     ON CONFLICT (user_id) DO UPDATE SET answers = $2, updated_at = CURRENT_TIMESTAMP`,
    [userId, answers]
  );
}

module.exports = { savePreferences };
