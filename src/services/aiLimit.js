const pool = require('../db');

const LOCK_ID = 7201;
const LAST_DAY = "created_at > LOCALTIMESTAMP - INTERVAL '1 day'";

function limits() {
  return {
    perUser: Number(process.env.AI_PLANS_PER_USER) || 5,
    total: Number(process.env.AI_PLANS_PER_DAY) || 50
  };
}

async function countRequests(db, userId) {
  const result = await db.query(
    `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE user_id = $1)::int AS mine FROM ai_requests WHERE ${LAST_DAY}`,
    [userId]
  );
  return result.rows[0];
}

async function remainingPlans(userId) {
  const { perUser, total } = limits();
  const used = await countRequests(pool, userId);
  return Math.max(0, Math.min(perUser - used.mine, total - used.total));
}

// Counts the request before it is sent. The lock stops several requests at once from passing the limit together.
async function reserveRequest(userId) {
  return pool.transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock($1)', [LOCK_ID]);
    const { perUser, total } = limits();
    const used = await countRequests(client, userId);
    if (used.mine >= perUser || used.total >= total) {
      return null;
    }
    const result = await client.query('INSERT INTO ai_requests (user_id) VALUES ($1) RETURNING id', [userId]);
    return result.rows[0].id;
  });
}

async function finishRequest(id, outcome) {
  await pool.query('UPDATE ai_requests SET outcome = $1 WHERE id = $2', [outcome, id]);
}

module.exports = { limits, remainingPlans, reserveRequest, finishRequest };
