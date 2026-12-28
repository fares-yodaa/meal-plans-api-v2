const fs = require('fs');
const path = require('path');

// Tests wipe their database, so they only run on a local one whose name ends in "_test".
const url = process.env.TEST_DATABASE_URL || 'postgresql://localhost:5432/meal_plans_v2_test';
const { hostname, pathname } = new URL(url);
if (!['localhost', '127.0.0.1'].includes(hostname) || !pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL must be a local database whose name ends in "_test".');
}

process.env.DATABASE_URL = url;
process.env.JWT_SECRET = 'test-secret';
process.env.AI_API_KEY = '';

const jwt = require('jsonwebtoken');
const pool = require('../src/db');
const app = require('../src/app');

let server;

async function start() {
  await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await pool.query(fs.readFileSync(path.join(__dirname, '../schema.sql'), 'utf8'));
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
}

async function stop() {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
}

async function tokenFor(email) {
  const result = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  return jwt.sign({ id: result.rows[0].id }, process.env.JWT_SECRET);
}

// Sends JSON, or a file when `type` is given.
async function request(method, url, { token, body, type = 'application/json' } = {}) {
  const response = await fetch(`http://127.0.0.1:${server.address().port}${url}`, {
    method,
    headers: { 'Content-Type': type, ...(token && { Authorization: 'Bearer ' + token }) },
    body: body === undefined || type !== 'application/json' ? body : JSON.stringify(body)
  });
  const isJson = (response.headers.get('content-type') || '').includes('json');
  return { status: response.status, headers: response.headers, body: isJson ? await response.json() : Buffer.from(await response.arrayBuffer()) };
}

module.exports = { start, stop, tokenFor, request, pool };
