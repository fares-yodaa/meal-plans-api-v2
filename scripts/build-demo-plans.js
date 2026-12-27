// Generates sample plans with the real planner and saves them to db/demo-plans.sql.
// Run against a local database that was just created from schema.sql, then run npm run db:build again.
const fs = require('fs');
const path = require('path');
const pool = require('../src/db');
const { createPlan } = require('../src/services/planService');

const base = { people: 4, days: 7, meals_per_day: 2, diet: 'none', allergies: ['nuts'], disliked: [], proteins: ['chicken'], equipment: ['stove', 'oven'], city: null, cuisines: ['Jordanian', 'Levantine'], max_prep_minutes: 90, leftovers: true, use_kitchen: false, use_ai: false };
const plans = [
  { name: 'Family week', store: 'Carrefour', weeksAgo: 6, answers: { budget: 45 } },
  { name: 'Quick dinners', store: 'Sameh Mall', weeksAgo: 4, answers: { budget: 30, meals_per_day: 1, max_prep_minutes: 45 } },
  { name: 'Week with guests', store: 'Cozmo', weeksAgo: 2, answers: { budget: 70, people: 6 } },
  { name: 'Low budget week', store: 'Carrefour', weeksAgo: 1, answers: { budget: 35, use_kitchen: true } },
  { name: 'Two weeks from several shops', store: null, weeksAgo: 1, answers: { budget: 95, days: 14, city: 'Amman' } },
  { name: 'This week', store: 'Carrefour', weeksAgo: 0, answers: { budget: 50, meals_per_day: 3 } }
];

function sql(value) {
  if (value === null) return 'NULL';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (typeof value === 'object') return sql(JSON.stringify(value));
  return `'${value.replace(/'/g, "''")}'`;
}

const values = (rows, columns) => rows.map((row) => `(${columns.map((column) => sql(row[column])).join(', ')})`).join(', ');

async function build() {
  const user = (await pool.query("SELECT id FROM users WHERE email = 'shopper@mealplan.local'")).rows[0];
  const planColumns = ['user_id', 'name', 'budget', 'people', 'source', 'supermarket_id', 'answers', 'substitutions', 'kitchen', 'kitchen_used', 'kitchen_saving', 'shopping_total', 'several_supermarkets'];
  const mealColumns = ['recipe_id', 'week', 'day_of_week', 'slot', 'servings', 'cost', 'is_leftover'];
  const itemColumns = ['ingredient_id', 'product_id', 'supermarket_id', 'product_name', 'category', 'pack_label', 'packs', 'unit_price', 'line_cost'];
  const parts = [];

  for (const [index, { name, store, weeksAgo, answers }] of plans.entries()) {
    const id = store && (await pool.query('SELECT id FROM supermarkets WHERE name = $1', [store])).rows[0].id;
    const plan = await createPlan(user.id, { ...base, ...answers, supermarket_id: id }, { name, seed: index + 1 });
    const meals = (await pool.query('SELECT * FROM plan_meals WHERE plan_id = $1 ORDER BY id', [plan.id])).rows;
    const items = (await pool.query('SELECT * FROM shopping_items WHERE plan_id = $1 ORDER BY id', [plan.id])).rows;
    parts.push(`WITH new_plan AS (
  INSERT INTO meal_plans (${planColumns.join(', ')}, created_at)
  VALUES (${planColumns.map((column) => sql(plan[column])).join(', ')}, LOCALTIMESTAMP - INTERVAL '${weeksAgo} weeks')
  RETURNING id
), new_meals AS (
  INSERT INTO plan_meals (plan_id, ${mealColumns.join(', ')})
  SELECT new_plan.id, m.* FROM new_plan, (VALUES ${values(meals, mealColumns)}) AS m
)
INSERT INTO shopping_items (plan_id, ${itemColumns.join(', ')})
SELECT new_plan.id, i.* FROM new_plan, (VALUES ${values(items, itemColumns)}) AS i;`);
    console.log(`${name}: ${plan.shopping_total.toFixed(2)} of ${plan.budget.toFixed(2)} JOD`);
  }
  fs.writeFileSync(path.join(__dirname, '../db/demo-plans.sql'), parts.join('\n\n') + '\n');
  await pool.end();
}

build();
