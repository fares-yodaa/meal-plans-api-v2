const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, stop, tokenFor, request, pool } = require('./helpers');

let shopper;
let admin;
let carrefour;
let cozmo;
let storeId;

const answers = (changes = {}) => ({
  people: 4, budget: 60, days: 7, meals_per_day: 2, diet: 'none', allergies: [], disliked: [], cuisines: [],
  max_prep_minutes: 90, leftovers: true, use_kitchen: false, use_ai: false, supermarket_id: storeId, ...changes
});
const generate = (changes, token = shopper) => request('POST', '/api/plans/generate', { token, body: answers(changes) });
// Plans aim close to the budget, so tests that change a plan raise its budget first.
const raiseBudget = (plan) => request('PUT', '/api/plans/' + plan.id, { token: shopper, body: { budget: 500 } });
const register = async (email) => (await request('POST', '/api/auth/register', { body: { name: 'New Shopper', email, password: 'secret1' } })).body;

before(async () => {
  await start();
  shopper = await tokenFor('shopper@mealplan.local');
  admin = await tokenFor('admin@mealplan.local');
  carrefour = await tokenFor('carrefour@mealplan.local');
  cozmo = await tokenFor('cozmo@mealplan.local');
  storeId = (await pool.query("SELECT id FROM supermarkets WHERE name = 'Carrefour'")).rows[0].id;
});
after(stop);

test('signs in, and rejects a wrong password or a missing token', async () => {
  const good = await request('POST', '/api/auth/login', { body: { email: 'shopper@mealplan.local', password: 'Shopper123!' } });
  assert.equal(good.status, 200);
  assert.equal(good.body.user.password_hash, undefined);
  assert.equal((await request('POST', '/api/auth/login', { body: { email: 'shopper@mealplan.local', password: 'wrong' } })).status, 401);
  assert.equal((await request('GET', '/api/plans')).status, 401);
});

test('nobody can register as an admin', async () => {
  const result = await request('POST', '/api/auth/register', { body: { name: 'X', email: 'x@example.com', password: 'secret1', role: 'admin' } });
  assert.equal(result.status, 400);
});

test('version 1 plans still work: add a meal, refuse one over budget, remove it', async () => {
  const { body } = await request('POST', '/api/plans', { token: shopper, body: { name: 'My own', budget: 10, people: 2 } });
  const url = '/api/plans/' + body.plan.id;
  const added = await request('POST', url + '/meals', { token: shopper, body: { recipe_id: 1, day_of_week: 'Monday' } });
  assert.equal(added.status, 201);
  assert.equal(added.body.total_cost, 9);
  const over = await request('POST', url + '/meals', { token: shopper, body: { recipe_id: 2, day_of_week: 'Monday' } });
  assert.equal(over.status, 400);
  assert.match(over.body.error, /exceeds your budget/);
  assert.equal((await request('DELETE', `${url}/meals/${added.body.meal.id}`, { token: shopper })).body.total_cost, 0);
  assert.equal((await request('GET', url + '/compare', { token: shopper })).status, 400);
});

test('each role only reaches its own routes', async () => {
  const denied = [
    ['GET', '/api/users', shopper], ['GET', '/api/my-store', shopper], ['PATCH', '/api/supermarkets/1', shopper],
    ['GET', '/api/users', carrefour], ['GET', '/api/plans', carrefour], ['GET', '/api/kitchen', carrefour],
    ['GET', '/api/plans', admin], ['GET', '/api/my-store', admin], ['POST', '/api/recipes', shopper], ['GET', '/api/admin/summary', carrefour]
  ];
  for (const [method, url, token] of denied) {
    assert.equal((await request(method, url, { token, body: method === 'GET' ? undefined : {} })).status, 403, `${method} ${url}`);
  }
});

test('generates a plan within budget and remembers the answers', async () => {
  const { status, body } = await generate();
  assert.equal(status, 201);
  assert.equal(body.plan.source, 'planner');
  assert.equal(body.meals.length, 14);
  assert.ok(body.total_cost <= 60);
  const listTotal = body.shopping_items.reduce((sum, item) => sum + item.line_cost, 0);
  assert.ok(Math.abs(listTotal - body.total_cost) < 0.01);
  const saved = await request('GET', '/api/preferences', { token: shopper });
  assert.equal(saved.body.answers.people, 4);
});

test('never plans food with a chosen allergen', async () => {
  const { body } = await generate({ allergies: ['nuts', 'dairy', 'gluten'], budget: 90 });
  const result = await pool.query(
    `SELECT DISTINCT i.name FROM shopping_items s JOIN ingredients i ON i.id = s.ingredient_id
     WHERE s.plan_id = $1 AND i.allergens && ARRAY['nuts', 'dairy', 'gluten']`,
    [body.plan.id]
  );
  assert.deepEqual(result.rows, []);
});

test('quotes a minimum budget that then works', async () => {
  const low = await generate({ budget: 2 });
  assert.equal(low.status, 422);
  assert.equal(low.body.code, 'BUDGET_TOO_LOW');
  assert.equal((await generate({ budget: low.body.minimum_budget })).status, 201);
});

test('rejects bad answers', async () => {
  for (const bad of [{ people: 0 }, { budget: 'lots' }, { days: 8 }, { days: 30 }, { diet: 'keto' }, { equipment: ['campfire'] }, { allergies: ['cats'] }, { supermarket_id: 9999 }]) {
    assert.equal((await generate(bad)).status, 400, JSON.stringify(bad));
  }
});

test('swaps a meal and keeps the total right', async () => {
  const { body } = await generate({ leftovers: false });
  await raiseBudget(body.plan);
  const meal = body.meals[0];
  const url = `/api/plans/${body.plan.id}/meals/${meal.id}`;
  const { options } = (await request('GET', url + '/options', { token: shopper })).body;
  const option = options.find((item) => item.within_budget);
  const swapped = await request('PUT', url, { token: shopper, body: { recipe_id: option.recipe_id } });
  assert.equal(swapped.status, 200);
  assert.equal(swapped.body.total_cost, option.new_total);
  assert.equal(swapped.body.meals[0].recipe_id, option.recipe_id);
});

test('compares supermarkets and moves the plan to another one', async () => {
  await pool.query('UPDATE products SET stock = 100');
  const { body } = await generate({ days: 3, diet: 'vegetarian' });
  await raiseBudget(body.plan);
  const url = '/api/plans/' + body.plan.id;
  const { supermarkets } = (await request('GET', url + '/compare', { token: shopper })).body;
  assert.equal(supermarkets.length, 5); // four supermarkets, and several together
  assert.equal(supermarkets.find((store) => store.is_current).total, body.total_cost);
  const other = supermarkets.find((store) => store.id && !store.is_current && store.within_budget);
  const moved = await request('PUT', url + '/supermarket', { token: shopper, body: { supermarket_id: other.id } });
  assert.equal(moved.body.total_cost, other.total);
  assert.equal(moved.body.supermarket.id, other.id);
});

test('refuses a budget below the cost of the plan', async () => {
  const { body } = await generate();
  const lowered = await request('PUT', '/api/plans/' + body.plan.id, { token: shopper, body: { budget: 5 } });
  assert.equal(lowered.status, 400);
  assert.match(lowered.body.error, /exceeds your budget/);
});

test('ticks shopping items, makes a PDF and makes a fresh copy', async () => {
  const { body } = await generate();
  const url = '/api/plans/' + body.plan.id;
  const ticked = await request('PATCH', `${url}/items/${body.shopping_items[0].id}`, { token: shopper, body: { checked: true } });
  assert.equal(ticked.body.item.checked, true);
  const pdf = await request('GET', url + '/pdf', { token: shopper });
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(pdf.body.subarray(0, 4).toString(), '%PDF');
  const copy = await request('POST', url + '/regenerate', { token: shopper });
  assert.equal(copy.status, 201);
  assert.match(copy.body.plan.name, /\(new\)$/);
});

test('uses kitchen food once', async () => {
  const { body } = await generate({ use_kitchen: true });
  assert.ok(body.plan.kitchen_used.length > 0);
  const url = `/api/plans/${body.plan.id}/use-kitchen`;
  const kitchenBefore = (await request('GET', '/api/kitchen', { token: shopper })).body.items;
  assert.equal((await request('POST', url, { token: shopper })).status, 200);
  assert.equal((await request('POST', url, { token: shopper })).status, 409);
  const kitchenAfter = (await request('GET', '/api/kitchen', { token: shopper })).body.items;
  const used = body.plan.kitchen_used[0];
  const amount = (items) => items.find((item) => item.ingredient_id === used.ingredientId)?.quantity ?? 0;
  assert.ok(Math.abs(amount(kitchenBefore) - amount(kitchenAfter) - used.quantity) < 0.01);
});

test('a shopper cannot open or change another shopper\'s plan', async () => {
  const { token } = await register('other@example.com');
  const { body } = await generate();
  const url = '/api/plans/' + body.plan.id;
  for (const [method, path] of [['GET', ''], ['GET', '/pdf'], ['GET', '/compare'], ['POST', '/regenerate'], ['DELETE', '']]) {
    assert.equal((await request(method, url + path, { token })).status, 403, method + path);
  }
});

test('a supermarket manages only its own products', async () => {
  const store = (await request('GET', '/api/my-store', { token: carrefour })).body;
  const product = store.products[0];
  const { ingredient_id, name, pack_label, pack_size, price } = product;
  const body = { ingredient_id, name, pack_label, pack_size, price, stock: 77 };
  const url = '/api/my-store/products/' + product.id;
  assert.equal((await request('PUT', url, { token: carrefour, body })).body.product.stock, 77);
  assert.equal((await request('PUT', url, { token: cozmo, body })).status, 403);
  assert.equal((await request('PUT', url, { token: carrefour, body: { ...body, price: -1 } })).status, 400);
  assert.equal((await request('POST', '/api/my-store/products', { token: carrefour, body })).status, 409);
});

test('a new supermarket waits for an admin before shoppers see it', async () => {
  const created = await request('POST', '/api/auth/register', {
    body: { name: 'Owner', email: 'owner@example.com', password: 'secret1', role: 'supermarket', store: { name: 'Corner Shop', branch: 'Jabal Amman', city: 'Amman' } }
  });
  assert.equal(created.status, 201);
  const visible = async () => (await request('GET', '/api/supermarkets', { token: shopper })).body.supermarkets.some((store) => store.name === 'Corner Shop');
  assert.equal(await visible(), false);
  const { id } = (await pool.query("SELECT id FROM supermarkets WHERE name = 'Corner Shop'")).rows[0];
  await request('PATCH', '/api/supermarkets/' + id, { token: admin, body: { status: 'active' } });
  assert.equal(await visible(), true);
});

test('an admin saves a recipe with ingredients and cannot delete one in use', async () => {
  const body = { title: 'Rice bowl', cost_per_serving: 1.2, prep_minutes: 20, ingredients: [{ ingredient_id: 1, quantity: 200 }] };
  const created = await request('POST', '/api/recipes', { token: admin, body });
  assert.equal(created.status, 201);
  const url = '/api/recipes/' + created.body.recipe.id;
  assert.equal((await request('GET', url, { token: admin })).body.recipe.ingredients.length, 1);
  assert.equal((await request('PUT', url, { token: admin, body: { ...body, ingredients: [{ ingredient_id: 9999, quantity: 1 }] } })).status, 400);
  assert.equal((await request('GET', url, { token: admin })).body.recipe.ingredients.length, 1);
  assert.equal((await request('DELETE', url, { token: admin })).status, 200);
  assert.equal((await request('DELETE', '/api/recipes/1', { token: admin })).status, 409);
});

test('adds up spending by week', async () => {
  const { body } = await request('GET', '/api/spending?weeks=4', { token: shopper });
  assert.equal(body.weeks.length, 4);
  const planned = body.weeks.reduce((sum, week) => sum + week.planned, 0);
  assert.ok(Math.abs(planned - body.summary.planned) < 0.01);
  assert.ok(body.categories.length > 0);
});
