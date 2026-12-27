const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { start, stop, tokenFor, request, pool } = require('./helpers');

let shopper;

before(async () => {
  await start();
  shopper = await tokenFor('shopper@mealplan.local');
});
after(stop);

test('shows saved ingredient replacements only for meals that use them', async () => {
  const family = await pool.query("SELECT id FROM meal_plans WHERE name = 'Family week'");
  const soup = await pool.query("SELECT id FROM recipes WHERE title = 'Freekeh soup with chicken'");
  const saved = await request('GET', '/api/plans/' + family.rows[0].id, { token: shopper });
  assert.equal(saved.status, 200);
  assert.ok(saved.body.replacements.some((item) =>
    item.recipe_id === soup.rows[0].id && item.original === 'Freekeh' && item.replacement === 'Bulgur'
  ));

  const quick = await pool.query("SELECT id FROM meal_plans WHERE name = 'Quick dinners'");
  const unused = await request('GET', '/api/plans/' + quick.rows[0].id, { token: shopper });
  assert.equal(unused.status, 200);
  assert.deepEqual(unused.body.replacements, []);
});

test('returns replacements for new plans and keeps them when the plan is reopened', async () => {
  const soup = (await pool.query("SELECT id FROM recipes WHERE title = 'Freekeh soup with chicken'")).rows[0].id;
  const store = (await pool.query("SELECT id FROM supermarkets WHERE name = 'Cozmo'")).rows[0].id;
  await pool.query('DELETE FROM recipe_ingredients WHERE recipe_id <> $1', [soup]);
  const answers = {
    people: 2, budget: 500, days: 1, meals_per_day: 1, diet: 'none', allergies: [], disliked: [], cuisines: [],
    max_prep_minutes: 90, leftovers: false, use_kitchen: false, use_ai: false, supermarket_id: store
  };

  const original = await request('POST', '/api/plans/generate', { token: shopper, body: answers });
  assert.equal(original.status, 201);
  assert.deepEqual(original.body.replacements, []);
  const reopenedOriginal = await request('GET', '/api/plans/' + original.body.plan.id, { token: shopper });
  assert.deepEqual(reopenedOriginal.body.replacements, []);

  await pool.query(
    "UPDATE products SET price = price * 10 WHERE supermarket_id = $1 AND ingredient_id = (SELECT id FROM ingredients WHERE name = 'Freekeh')",
    [store]
  );
  const full = await request('POST', '/api/plans/generate', { token: shopper, body: answers });
  assert.equal(full.status, 201);
  const budget = Math.round((full.body.total_cost - 1) * 100) / 100;
  const changed = await request('POST', '/api/plans/generate', { token: shopper, body: { ...answers, budget } });
  assert.equal(changed.status, 201);
  assert.ok(changed.body.replacements.some((item) => item.original === 'Freekeh' && item.replacement === 'Bulgur'));

  const reopened = await request('GET', '/api/plans/' + changed.body.plan.id, { token: shopper });
  assert.deepEqual(reopened.body.replacements, changed.body.replacements);
});
