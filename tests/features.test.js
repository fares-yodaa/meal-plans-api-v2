const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, stop, tokenFor, request, pool } = require('./helpers');

let shopper;
let admin;
let carrefour;
let cozmo;

const answers = (changes = {}) => ({ people: 2, budget: 60, days: 7, meals_per_day: 1, diet: 'none', supermarket_id: null, city: 'Amman', ...changes });
const generate = (changes, token = shopper) => request('POST', '/api/plans/generate', { token, body: answers(changes) });
const register = async (email, changes = {}) => (await request('POST', '/api/auth/register', { body: { name: 'New Person', email, password: 'secret1', ...changes } })).body;
const login = (email, password) => request('POST', '/api/auth/login', { body: { email, password } });
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

before(async () => {
  await start();
  shopper = await tokenFor('shopper@mealplan.local');
  admin = await tokenFor('admin@mealplan.local');
  carrefour = await tokenFor('carrefour@mealplan.local');
  cozmo = await tokenFor('cozmo@mealplan.local');
});
after(stop);

test('plans a month that buys from several supermarkets in one city', async () => {
  const { status, body } = await generate({ days: 28, budget: 150 });
  assert.equal(status, 201);
  assert.equal(body.meals.length, 28);
  assert.deepEqual([...new Set(body.meals.map((meal) => meal.week))], [1, 2, 3, 4]);
  assert.equal(body.plan.several_supermarkets, true);
  assert.ok(body.total_cost <= 150);
  assert.ok(new Set(body.shopping_items.map((item) => item.supermarket_id)).size > 1);
  const outside = await pool.query("SELECT 1 FROM shopping_items si JOIN supermarkets s ON s.id = si.supermarket_id WHERE si.plan_id = $1 AND s.city <> 'Amman'", [body.plan.id]);
  assert.equal(outside.rows.length, 0);
  assert.equal((await request('GET', `/api/plans/${body.plan.id}/pdf`, { token: shopper })).status, 200);
  assert.equal((await generate({ city: 'Atlantis' })).status, 400);
});

test('swaps, compares and moves a plan with several supermarkets', async () => {
  await pool.query('UPDATE products SET stock = 200');
  const { body } = await generate({ days: 14 });
  const url = '/api/plans/' + body.plan.id;
  await request('PUT', url, { token: shopper, body: { budget: 500 } });
  const meal = body.meals.find((item) => item.week === 2);
  const { options } = (await request('GET', `${url}/meals/${meal.id}/options`, { token: shopper })).body;
  const swapped = await request('PUT', `${url}/meals/${meal.id}`, { token: shopper, body: { recipe_id: options[0].recipe_id } });
  assert.equal(swapped.body.total_cost, options[0].new_total);
  assert.equal(swapped.body.meals.find((item) => item.week === 2 && item.day_of_week === meal.day_of_week).recipe_id, options[0].recipe_id);

  const { supermarkets } = (await request('GET', url + '/compare', { token: shopper })).body;
  const several = supermarkets.find((store) => store.id === null);
  assert.equal(several.is_current, true);
  assert.equal(several.total, swapped.body.total_cost);
  const store = supermarkets.find((item) => item.id && item.total);
  const moved = await request('PUT', url + '/supermarket', { token: shopper, body: { supermarket_id: store.id } });
  assert.equal(moved.body.plan.several_supermarkets, false);
  assert.equal(moved.body.total_cost, store.total);
  const back = await request('PUT', url + '/supermarket', { token: shopper, body: { supermarket_id: null } });
  assert.equal(back.body.plan.several_supermarkets, true);
  assert.equal((await request('POST', url + '/regenerate', { token: shopper })).status, 201);
});

test('shares a shopping list without personal details, until it is stopped', async () => {
  const { body } = await generate();
  const url = `/api/plans/${body.plan.id}/share`;
  const { share_token: token } = (await request('POST', url, { token: shopper })).body;
  assert.equal((await request('POST', url, { token: shopper })).body.share_token, token);
  const shared = await request('GET', '/api/shared/' + token);
  assert.equal(shared.status, 200);
  assert.deepEqual(Object.keys(shared.body).sort(), ['items', 'name', 'total']);
  assert.equal(shared.body.items.length, body.shopping_items.length);
  const { token: stranger } = await register('stranger@example.com');
  assert.equal((await request('POST', url, { token: stranger })).status, 403);
  await request('DELETE', url, { token: shopper });
  assert.equal((await request('GET', '/api/shared/' + token)).status, 404);
});

test('a shopper updates their account, password and preferences, and deletes the account', async () => {
  const { token } = await register('me@example.com');
  const account = await request('PATCH', '/api/auth/me', { token, body: { name: 'Lina', phone: '+962 79 000 0000', city: 'Amman' } });
  assert.equal(account.body.user.city, 'Amman');
  assert.equal((await request('PATCH', '/api/auth/me', { token, body: { email: 'lina@example.com' } })).status, 403);
  assert.equal((await request('PATCH', '/api/auth/me', { token, body: { email: 'admin@mealplan.local', current_password: 'secret1' } })).status, 409);
  const email = await request('PATCH', '/api/auth/me', { token, body: { email: 'lina@example.com', current_password: 'secret1' } });
  assert.equal(email.body.user.email, 'lina@example.com');

  assert.equal((await request('PUT', '/api/auth/password', { token, body: { current_password: 'wrong', new_password: 'secret2' } })).status, 403);
  assert.equal((await request('PUT', '/api/auth/password', { token, body: { current_password: 'secret1', new_password: 'secret2' } })).status, 200);
  assert.equal((await login('lina@example.com', 'secret1')).status, 401);
  assert.equal((await login('lina@example.com', 'secret2')).status, 200);

  const saved = await request('PUT', '/api/preferences', { token, body: { people: 5, diet: 'halal', proteins: ['fish'] } });
  assert.equal(saved.body.answers.people, 5);
  assert.equal((await request('PUT', '/api/preferences', { token, body: { people: 50 } })).status, 400);
  assert.equal((await request('GET', '/api/preferences', { token })).body.answers.diet, 'halal');

  assert.equal((await request('DELETE', '/api/auth/me', { token, body: { current_password: 'nope' } })).status, 403);
  assert.equal((await request('DELETE', '/api/auth/me', { token, body: { current_password: 'secret2' } })).status, 200);
  assert.equal((await request('GET', '/api/auth/me', { token })).status, 401);
});

test('saves recipes for one shopper only', async () => {
  const { token: other } = await register('saver@example.com');
  const isSaved = async (token) => (await request('GET', '/api/recipes/1', { token })).body.recipe.is_saved;
  assert.equal((await request('PUT', '/api/recipes/1/save', { token: shopper })).status, 200);
  assert.equal((await request('PUT', '/api/recipes/1/save', { token: shopper })).status, 200);
  assert.equal(await isSaved(shopper), true);
  assert.equal(await isSaved(other), false);
  await request('DELETE', '/api/recipes/1/save', { token: shopper });
  assert.equal(await isSaved(shopper), false);
});

test('a suggested recipe is hidden until an admin approves it', async () => {
  const body = { title: 'Store special', cost_per_serving: 0.01, meal_type: 'main', prep_minutes: 10, equipment: ['stove'], ingredients: [{ ingredient_id: 1, quantity: 10 }] };
  assert.equal((await request('POST', '/api/recipes', { token: shopper, body })).status, 403);
  assert.equal((await request('POST', '/api/recipes', { token: carrefour, body: { ...body, ingredients: [] } })).status, 400);
  const created = await request('POST', '/api/recipes', { token: carrefour, body });
  assert.equal(created.body.recipe.status, 'pending');
  const url = '/api/recipes/' + created.body.recipe.id;
  assert.equal((await request('GET', url, { token: shopper })).status, 404);
  assert.equal((await request('GET', url, { token: cozmo })).status, 404);
  assert.equal((await request('GET', url, { token: carrefour })).status, 200);
  const planned = await generate({ days: 7, budget: 500 });
  assert.ok(planned.body.meals.every((meal) => meal.title !== 'Store special'));
  assert.equal((await request('PATCH', url + '/status', { token: carrefour, body: { status: 'approved' } })).status, 403);
  assert.equal((await request('PATCH', url + '/status', { token: admin, body: { status: 'approved' } })).status, 200);
  assert.equal((await request('PATCH', url + '/status', { token: admin, body: { status: 'rejected' } })).status, 404);
  assert.equal((await request('GET', url, { token: shopper })).status, 200);
});

test('a store edits its profile and adds a photo, description and allergens', async () => {
  const profile = { name: 'Carrefour', branch: 'City Mall', city: 'Amman', address: 'King Abdullah II St', opening_hours: '9 am to 11 pm' };
  assert.equal((await request('PATCH', '/api/my-store', { token: carrefour, body: profile })).body.store.address, profile.address);
  assert.equal((await request('PATCH', '/api/my-store', { token: carrefour, body: { ...profile, name: 'Cozmo', branch: 'Sweifieh' } })).status, 409);

  const { products } = (await request('GET', '/api/my-store', { token: carrefour })).body;
  const product = products.find((item) => item.ingredient_name === 'Basmati rice');
  const edited = await request('PUT', '/api/my-store/products/' + product.id, { token: carrefour, body: { ...product, description: 'Long grain rice', extra_allergens: ['nuts'] } });
  assert.equal(edited.body.product.description, 'Long grain rice');
  const planned = await generate({ supermarket_id: (await pool.query("SELECT id FROM supermarkets WHERE name = 'Carrefour'")).rows[0].id, city: null, allergies: ['nuts'], meals_per_day: 3, days: 14, budget: 300 });
  assert.equal(planned.status, 201);
  assert.ok(planned.body.shopping_items.every((item) => item.product_id !== product.id));

  const url = `/api/my-store/products/${product.id}/photo`;
  assert.equal((await request('PUT', url, { token: carrefour, type: 'image/png', body: Buffer.from('<script>') })).status, 400);
  assert.equal((await request('PUT', url, { token: cozmo, type: 'image/png', body: PIXEL })).status, 403);
  assert.equal((await request('PUT', url, { token: carrefour, type: 'image/png', body: Buffer.concat([PIXEL, Buffer.alloc(1100000)]) })).status, 413);
  assert.equal((await request('PUT', url, { token: carrefour, type: 'image/png', body: PIXEL })).status, 200);
  const photo = await request('GET', '/api/product-photos/' + product.id);
  assert.equal(photo.headers.get('content-type'), 'image/png');
  assert.deepEqual(photo.body, PIXEL);
  await request('DELETE', url, { token: carrefour });
  assert.equal((await request('GET', '/api/product-photos/' + product.id)).status, 404);
});

test('imports products from a CSV file, all or nothing', async () => {
  const send = (body) => request('POST', '/api/my-store/products/import', { token: cozmo, type: 'text/csv', body });
  const header = 'ingredient,name,pack_label,pack_size,price,stock,description,extra_allergens\n';
  const good = await send(header + 'Honey,"Honey, wild",250 g,250,2.5,20,From the north,nuts\nBasmati rice,Basmati rice,1 kg,1000,1.9,33,,\n');
  assert.deepEqual(good.body, { added: 1, updated: 1 });
  const bad = await send(header + 'Honey,New honey,1 kg,1000,9,5,,\nUnicorn,Horn,1 kg,1000,9,5,,\nHoney,Free honey,1 kg,1000,,5,,\n');
  assert.equal(bad.status, 400);
  assert.deepEqual(bad.body.errors.map((item) => item.line), [3, 4]);
  const { products } = (await request('GET', '/api/my-store', { token: cozmo })).body;
  assert.ok(!products.some((item) => item.name === 'New honey'));
  assert.equal(products.find((item) => item.name === 'Basmati rice').stock, 33);
  assert.equal((await send('name,price\nHoney,2\n')).status, 400);
  assert.equal((await send('')).status, 400);
});

test('an admin suspends an account and brings it back', async () => {
  const { token, user } = await register('blocked@example.com');
  const change = (body, id = user.id) => request('PATCH', '/api/users/' + id, { token: admin, body });
  assert.equal((await change({ status: 'suspended' })).status, 200);
  assert.equal((await request('GET', '/api/plans', { token })).status, 401);
  assert.equal((await login('blocked@example.com', 'secret1')).status, 403);
  await change({ status: 'active' });
  assert.equal((await request('GET', '/api/plans', { token })).status, 200);
  const adminId = (await pool.query("SELECT id FROM users WHERE email = 'admin@mealplan.local'")).rows[0].id;
  assert.equal((await change({ status: 'suspended' }, adminId)).status, 400);
  assert.equal((await change({ role: 'boss' })).status, 400);
  assert.equal((await change({ role: 'supermarket' })).status, 400);
  assert.equal((await change({ role: 'admin' })).body.user.role, 'admin');
  assert.equal((await request('GET', '/api/users', { token })).status, 200);
});

test('an admin adds a supermarket for an account and rejects a waiting one', async () => {
  const { token } = await register('grocer@example.com');
  const body = { name: 'Grocer', branch: 'Khalda', city: 'Amman', owner_email: 'grocer@example.com' };
  assert.equal((await request('POST', '/api/supermarkets', { token: carrefour, body })).status, 403);
  assert.equal((await request('POST', '/api/supermarkets', { token: admin, body })).status, 201);
  assert.equal((await request('GET', '/api/my-store', { token })).body.store.status, 'active');
  assert.equal((await request('POST', '/api/supermarkets', { token: admin, body: { ...body, branch: 'Abdoun' } })).status, 409);
  const stores = (await request('GET', '/api/supermarkets', { token: admin })).body.supermarkets;
  assert.equal(stores.find((store) => store.name === 'Grocer').owner_email, 'grocer@example.com');
  const reject = (name) => request('PATCH', '/api/supermarkets/' + stores.find((store) => store.name === name).id, { token: admin, body: { status: 'rejected' } });
  assert.equal((await reject('Al-Salam Market')).body.supermarket.status, 'rejected');
  assert.equal((await reject('Carrefour')).status, 404);
  const visible = (await request('GET', '/api/supermarkets', { token: shopper })).body.supermarkets;
  assert.ok(visible.every((store) => store.name !== 'Al-Salam Market' && store.owner_email === null));
});

test('the admin summary, report and settings work, and only for admins', async () => {
  const { totals, pending, activity, weeks } = (await request('GET', '/api/admin/summary', { token: admin })).body;
  assert.ok(totals.users > 5 && totals.plans > 5);
  assert.ok(Array.isArray(pending));
  assert.equal(activity.length, 8);
  assert.equal(weeks.length, 8);
  assert.ok(weeks.at(-1).plans > 0);
  const report = await request('GET', '/api/admin/report.csv', { token: admin });
  const lines = report.body.toString().trim().split('\n');
  assert.equal(lines.length, 13);
  assert.match(lines[0], /^week_starting,/);
  assert.ok(!report.body.includes('@'));

  const { settings } = (await request('GET', '/api/admin/settings', { token: admin })).body;
  assert.equal((await request('PUT', '/api/admin/settings', { token: admin, body: { ...settings, low_stock_level: 0 } })).status, 400);
  await request('PUT', '/api/admin/settings', { token: admin, body: { ...settings, approve_supermarkets: false, ai_plans_per_user: 2 } });
  assert.equal((await request('GET', '/api/ai/status', { token: shopper })).body.limit, 2);
  const store = await register('quick@example.com', { role: 'supermarket', store: { name: 'Quick', branch: 'Dabouq', city: 'Amman' } });
  assert.equal((await request('GET', '/api/my-store', { token: store.token })).body.store.status, 'active');
  for (const url of ['summary', 'report.csv', 'settings']) {
    assert.equal((await request('GET', '/api/admin/' + url, { token: shopper })).status, 403);
  }
});
