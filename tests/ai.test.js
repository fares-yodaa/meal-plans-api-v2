const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { start, stop, tokenFor, request, pool } = require('./helpers');

// A stand-in for the DeepSeek API, so the real request code runs without a key or any cost.
let provider;
let replies = [];
let received = [];
let shopper;
let storeId;

const toMeals = (question, pick) => question.meals_to_fill.map((meal, index) => ({ day: meal.day, slot: meal.slot, recipe_id: pick(meal, index, question) }));
const reply = (meals, finishReason = 'stop') => ({
  choices: [{ index: 0, finish_reason: finishReason, message: { role: 'assistant', content: JSON.stringify({ meals }) } }]
});
const blank = () => ({ choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: '   ' } }] });
const cheapest = (question) => {
  const mains = question.recipes.filter((recipe) => recipe.meal_type === 'main').sort((a, b) => a.cost_for_household_jod - b.cost_for_household_jod);
  return toMeals(question, (meal, index) => mains[index % 4].id);
};
const dearest = (question) => {
  const mains = question.recipes.filter((recipe) => recipe.meal_type === 'main').sort((a, b) => b.cost_for_household_jod - a.cost_for_household_jod);
  return toMeals(question, (meal, index) => mains[index % 3].id);
};

const generate = (changes = {}) => request('POST', '/api/plans/generate', {
  token: shopper,
  body: { people: 2, budget: 25, days: 5, meals_per_day: 1, diet: 'none', allergies: [], leftovers: false, use_ai: true, supermarket_id: storeId, ...changes }
});

before(async () => {
  await start();
  shopper = await tokenFor('shopper@mealplan.local');
  storeId = (await pool.query("SELECT id FROM supermarkets WHERE name = 'Carrefour'")).rows[0].id;
  provider = http.createServer((req, res) => {
    let text = '';
    req.on('data', (part) => { text += part; });
    req.on('end', () => {
      const body = JSON.parse(text);
      received.push(body);
      const next = replies.shift();
      const result = next(JSON.parse(body.messages[1].content));
      res.writeHead(result.status || 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result.body || result));
    });
  });
  await new Promise((resolve) => provider.listen(0, '127.0.0.1', resolve));
  process.env.AI_BASE_URL = `http://127.0.0.1:${provider.address().port}`;
});
beforeEach(async () => {
  process.env.AI_API_KEY = 'test-key';
  replies = [];
  received = [];
  await pool.query('DELETE FROM ai_requests');
});
after(async () => {
  provider.close();
  await stop();
});

test('saves a plan that the AI chose and our checks accepted', async () => {
  replies = [(question) => reply(cheapest(question))];
  const { status, body } = await generate();
  assert.equal(status, 201);
  assert.equal(body.plan.source, 'ai');
  assert.equal(body.meals.length, 5);
  assert.ok(body.total_cost <= 25);
  assert.equal((await request('GET', '/api/ai/status', { token: shopper })).body.remaining, 4);
});

test('sends no personal data and leaves out unsafe recipes', async () => {
  replies = [(question) => reply(cheapest(question))];
  await generate({ allergies: ['nuts', 'dairy'], disliked: ['Mushrooms'] });
  const sent = JSON.stringify(received[0]);
  for (const secret of ['shopper@mealplan.local', 'Shopper', 'allerg', 'Mushrooms']) {
    assert.ok(!sent.includes(secret), secret);
  }
  const { recipes } = JSON.parse(received[0].messages[1].content);
  const unsafe = await pool.query(
    `SELECT DISTINCT r.title FROM recipes r JOIN recipe_ingredients ri ON ri.recipe_id = r.id JOIN ingredients i ON i.id = ri.ingredient_id
     WHERE i.allergens && ARRAY['nuts', 'dairy']`
  );
  const titles = recipes.map((recipe) => recipe.title);
  assert.ok(titles.length > 5);
  assert.deepEqual(unsafe.rows.filter((row) => titles.includes(row.title)), []);
});

test('sends an over-budget plan back once, with the real total', async () => {
  replies = [(question) => reply(dearest(question)), (question) => reply(cheapest(question))];
  const { body } = await generate();
  assert.equal(body.plan.source, 'ai');
  assert.equal(received.length, 2);
  assert.match(received[1].messages[3].content, /costs [\d.]+ JOD, but the budget is 25\.00 JOD/);
});

test('uses the normal planner when both answers are rejected', async () => {
  replies = [(question) => reply(dearest(question)), (question) => reply(dearest(question))];
  const { status, body } = await generate();
  assert.equal(status, 201);
  assert.equal(body.plan.source, 'planner');
  assert.match(body.plan.source_note, /did not pass/);
  assert.ok(body.total_cost <= 25);
  assert.equal((await pool.query('SELECT outcome FROM ai_requests')).rows[0].outcome, 'rejected');
});

test('asks again when the answer is blank', async () => {
  replies = [blank, (question) => reply(cheapest(question))];
  assert.equal((await generate()).body.plan.source, 'ai');
  assert.equal(received[1].messages.length, 2);
  replies = [blank, blank];
  assert.equal((await generate()).body.plan.source, 'planner');
});

test('rejects invented recipes, missing meals and repeats on one day', async () => {
  const bad = [
    (question) => toMeals(question, () => 999999),
    (question) => cheapest(question).slice(1),
    (question) => toMeals(question, (meal, index, all) => all.recipes.find((recipe) => recipe.meal_type === 'main').id)
  ];
  for (const answer of bad) {
    replies = [(question) => reply(answer(question)), (question) => reply(answer(question))];
    const { body } = await generate({ meals_per_day: 2, budget: 80 });
    assert.equal(body.plan.source, 'planner');
  }
});

test('uses the normal planner when the AI is down or stops early', async () => {
  const down = () => ({ status: 401, body: { type: 'error', error: { type: 'authentication_error', message: 'bad key' } } });
  for (const failure of [down, (question) => reply(cheapest(question), 'length')]) {
    replies = [failure];
    const { status, body } = await generate();
    assert.equal(status, 201);
    assert.equal(body.plan.source, 'planner');
    assert.match(body.plan.source_note, /could not make this plan/);
  }
});

test('stops asking the AI at the daily limit, even for requests at the same time', async () => {
  replies = Array.from({ length: 8 }, () => (question) => reply(cheapest(question)));
  const results = await Promise.all(Array.from({ length: 8 }, () => generate()));
  assert.ok(results.every((result) => result.status === 201));
  assert.equal(results.filter((result) => result.body.plan.source === 'ai').length, 5);
  assert.equal(received.length, 5);
});

test('works without a key and never calls the AI', async () => {
  process.env.AI_API_KEY = '';
  const { status, body } = await generate();
  assert.equal(status, 201);
  assert.match(body.plan.source_note, /not set up yet/);
  assert.equal(received.length, 0);
});

test('does not spend a request when the budget is impossible', async () => {
  assert.equal((await generate({ budget: 1 })).status, 422);
  assert.equal(received.length, 0);
});
