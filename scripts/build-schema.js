// Builds schema.sql (new databases) and upgrade.sql (existing ones) from db/*.sql and scripts/seed-data.js.
// Run: npm run db:build
const fs = require('fs');
const path = require('path');
const { stores, ingredients, version1Recipes, newRecipes, kitchen, nutrition, proteins, equipment } = require('./seed-data');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, 'db', file), 'utf8').trim();
const STORE_PASSWORD_HASH = '$2b$10$yVYJN1ngeu.I6Yg1uNblou7Agtp9eDBOwG1uID1wpRYpKIHRFcgHu';

function sql(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return `'{${value.join(',')}}'`;
  return `'${String(value).replace(/'/g, "''")}'`;
}

const row = (values) => `(${values.map(sql).join(', ')})`;
const insert = (table, columns, rows) => `INSERT INTO ${table} (${columns.join(', ')}) VALUES\n${rows.join(',\n')};`;
const idOf = (table, column, value) => `(SELECT id FROM ${table} WHERE ${column} = ${sql(value)})`;

// The same seed always gives the same stock, so schema.sql only changes when the data does.
let seed = 7;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}

const toFiveQirsh = (value) => Math.max(0.05, Math.round(value * 20) / 20);

function costPerServing(items) {
  const total = items.reduce((sum, [key, quantity]) => {
    const [, , , , , packSize, , price] = ingredients[key];
    return sum + (price / packSize) * quantity;
  }, 0);
  return toFiveQirsh(total / 4);
}

function stockLevel() {
  const chance = random();
  if (chance < 0.04) return 0;
  if (chance < 0.12) return Math.floor(random() * 8) + 1;
  return Math.floor(random() * 140) + 15;
}

const ingredientRows = Object.values(ingredients).map(([name, category, unit, allergens, animal]) => row([name, category, unit, allergens, animal]));

const substituteUpdates = Object.values(ingredients)
  .filter((item) => item[8])
  .map((item) => `UPDATE ingredients SET substitute_id = ${idOf('ingredients', 'name', ingredients[item[8]][0])} WHERE name = ${sql(item[0])};`);

const productRows = stores.flatMap(([store, , , , , factor, missing]) =>
  Object.entries(ingredients)
    .filter(([key]) => !missing.includes(key))
    .map(([, [name, , , , , packSize, packLabel, price, , productName]]) => {
      const storePrice = toFiveQirsh(price * factor * (0.96 + random() * 0.08));
      return `(${idOf('supermarkets', 'name', store)}, ${idOf('ingredients', 'name', name)}, ${[productName, packLabel, packSize, storePrice, stockLevel()].map(sql).join(', ')})`;
    })
);

const version1Updates = Object.entries(version1Recipes).map(([title, [mealType, cuisine, minutes, , steps]]) =>
  `UPDATE recipes SET meal_type = ${sql(mealType)}, cuisine = ${sql(cuisine)}, prep_minutes = ${minutes}, instructions = ${sql(steps.join('\n'))} WHERE title = ${sql(title)};`);

const newRecipeRows = newRecipes.map(([title, mealType, cuisine, minutes, description, items, steps]) => {
  const category = mealType === 'breakfast' ? 'Breakfast' : /soup/i.test(title) ? 'Soup' : 'Main';
  return row([title, description, category, costPerServing(items), mealType, cuisine, minutes, steps.join('\n')]);
});

const recipeItems = [
  ...Object.entries(version1Recipes).map(([title, recipe]) => [title, recipe[3]]),
  ...newRecipes.map((recipe) => [recipe[0], recipe[5]])
];
const recipeIngredientRows = recipeItems.flatMap(([title, items]) =>
  items.map(([key, quantity]) => `(${idOf('recipes', 'title', title)}, ${idOf('ingredients', 'name', ingredients[key][0])}, ${quantity})`));

const proteinOf = (key) => Object.keys(proteins).find((protein) => proteins[protein].includes(key)) ?? null;
// Nutrition is stored per unit (1 g, 1 ml or 1 piece), so it can be multiplied by the amounts in a recipe.
const perUnit = (key) => nutrition[key].map((amount) => (ingredients[key][2] === 'pc' ? amount : amount / 100));

const detailUpdates = [
  `UPDATE ingredients SET protein = d.protein, kcal = d.kcal, protein_g = d.protein_g, carbs_g = d.carbs_g FROM (VALUES
${Object.keys(ingredients).map((key) => row([ingredients[key][0], proteinOf(key), ...perUnit(key)])).join(',\n')}
) AS d(name, protein, kcal, protein_g, carbs_g) WHERE ingredients.name = d.name;`,
  ...Object.entries(equipment).map(([tool, titles]) =>
    `UPDATE recipes SET equipment = array_append(equipment, '${tool}') WHERE title IN (${titles.map(sql).join(', ')});`)
];

const demoPlans = path.join(root, 'db', 'demo-plans.sql');

// The tables and indexes that the upgrade adds are copied from tables.sql, so they are only written once.
const addedByUpgrade = /^(CREATE TABLE (product_photos|saved_recipes|activity|app_settings)|INSERT INTO app_settings|CREATE INDEX (idx_shopping_items_supermarket|idx_activity_created))\b/;
const newTables = read('tables.sql')
  .split(/;\n+/)
  .map((statement) => statement.replace(/^--.*\n/, '').replace(/;$/, ''))
  .filter((statement) => addedByUpgrade.test(statement))
  .map((statement) => statement + ';');

const parts = [
  read('tables.sql'),
  read('version1-recipes.sql'),
  ...version1Updates,
  insert('recipes', ['title', 'description', 'category', 'cost_per_serving', 'meal_type', 'cuisine', 'prep_minutes', 'instructions'], newRecipeRows),
  insert('ingredients', ['name', 'category', 'unit', 'allergens', 'animal'], ingredientRows),
  ...substituteUpdates,
  insert('recipe_ingredients', ['recipe_id', 'ingredient_id', 'quantity'], recipeIngredientRows),
  ...detailUpdates,
  read('version1-plans.sql'),
  insert('users', ['name', 'email', 'password_hash', 'role'], stores.map(([name, , , email]) => row([name + ' Manager', email, STORE_PASSWORD_HASH, 'supermarket']))),
  insert('supermarkets', ['owner_id', 'name', 'branch', 'city', 'status'], stores.map(([name, branch, city, email, status]) => `(${idOf('users', 'email', email)}, ${[name, branch, city, status].map(sql).join(', ')})`)),
  insert('products', ['supermarket_id', 'ingredient_id', 'name', 'pack_label', 'pack_size', 'price', 'stock'], productRows),
  insert('kitchen_items', ['user_id', 'ingredient_id', 'quantity'], kitchen.map(([key, quantity]) => `(${idOf('users', 'email', 'shopper@mealplan.local')}, ${idOf('ingredients', 'name', ingredients[key][0])}, ${quantity})`)),
  fs.existsSync(demoPlans) ? read('demo-plans.sql') : ''
];

fs.writeFileSync(path.join(root, 'schema.sql'), parts.filter(Boolean).join('\n\n') + '\n');
fs.writeFileSync(path.join(root, 'upgrade.sql'), ['BEGIN;', read('upgrade-tables.sql'), ...newTables, ...detailUpdates, 'COMMIT;'].join('\n\n') + '\n');
console.log(`schema.sql: ${recipeItems.length} recipes, ${ingredientRows.length} ingredients, ${productRows.length} products, ${stores.length} supermarkets`);
