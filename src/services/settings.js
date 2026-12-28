const pool = require('../db');

async function getSettings(db = pool) {
  const result = await db.query(
    'SELECT ai_enabled, ai_plans_per_user, ai_plans_per_day, low_stock_level, approve_supermarkets FROM app_settings WHERE id = 1'
  );
  return result.rows[0];
}

module.exports = { getSettings };
