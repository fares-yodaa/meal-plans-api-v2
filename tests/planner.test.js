const test = require('node:test');
const assert = require('node:assert/strict');
const planner = require('../src/services/planner');
const { ingredients, recipes, products } = require('./fixtures');

const base = { recipes, ingredients, products, prefs: {}, budget: 60, days: 7, mealsPerDay: 2, householdSize: 4, seed: 42 };
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.011, `${actual} should be about ${expected}`);
const withStock = (id, stock) => products.map((product) => (product.id === id ? { ...product, stock } : product));

test('uses the cheapest product that is in stock', () => {
  const index = planner.buildPriceIndex(products);
  assert.equal(index.get(2).id, 2);
  assert.equal(index.get(4).id, 4);
});

test('blocks allergens, diets and disliked food', () => {
  const byName = (name) => ingredients.find((item) => item.name === name);
  assert.equal(planner.ingredientAllowed(byName('Pine nuts'), { allergies: ['nuts'] }), false);
  assert.equal(planner.ingredientAllowed(byName('Chicken thighs'), { diet: 'vegetarian' }), false);
  assert.equal(planner.ingredientAllowed(byName('Labneh'), { diet: 'vegetarian' }), true);
  assert.equal(planner.ingredientAllowed(byName('Labneh'), { diet: 'vegan' }), false);
  assert.equal(planner.ingredientAllowed(byName('Mushrooms'), { disliked: ['mushroom'] }), false);
});

test('scales the cost of a recipe with the servings', () => {
  const context = planner.createContext({ recipes, ingredients, products });
  const soup = recipes.find((recipe) => recipe.id === 202);
  near(planner.recipeCost(soup, 4, context), 0.72);
  near(planner.recipeCost(soup, 8, context), 1.44);
});

test('adds up ingredients across meals and buys whole packs', () => {
  const context = planner.createContext({ recipes, ingredients, products });
  const meals = [0, 1, 2].map((day) => ({ day, slot: 'dinner', recipeId: 202, servings: 4 }));
  const { items, total } = planner.buildShoppingList(meals, context);
  const lentils = items.find((item) => item.ingredientId === 4);
  assert.equal(lentils.quantityNeeded, 1200);
  assert.equal(lentils.packs, 2);
  near(total, items.reduce((sum, item) => sum + item.lineCost, 0));
});

test('fills every meal, stays within the budget and never repeats a recipe in a day', () => {
  const plan = planner.generatePlan(base);
  assert.equal(plan.meals.length, 14);
  assert.equal(plan.status, 'ok');
  assert.ok(plan.total <= 60);
  for (let day = 0; day < 7; day++) {
    const ids = plan.meals.filter((meal) => meal.day === day).map((meal) => meal.recipeId);
    assert.equal(new Set(ids).size, ids.length);
  }
});

test('gives the same plan for the same seed', () => {
  assert.deepEqual(planner.generatePlan(base).meals, planner.generatePlan(base).meals);
});

test('cooks a double dinner and serves the rest for lunch the next day', () => {
  const plan = planner.generatePlan({ ...base, leftovers: true });
  const lunch = plan.meals.find((meal) => meal.day === 2 && meal.slot === 'lunch');
  const dinner = plan.meals.find((meal) => meal.day === 1 && meal.slot === 'dinner');
  assert.equal(lunch.isLeftover, true);
  assert.equal(lunch.recipeId, dinner.recipeId);
  assert.equal(lunch.cost, 0);
  assert.equal(dinner.servings, 8);
});

test('swaps to cheaper ingredients when the budget is tight', () => {
  const few = { ...base, recipes: recipes.filter((recipe) => [201, 205].includes(recipe.id)), mealsPerDay: 1 };
  const roomy = planner.generatePlan({ ...few, budget: 500 });
  const tight = planner.generatePlan({ ...few, budget: roomy.total - 0.5 });
  assert.equal(roomy.substitutions.length, 0);
  assert.ok(tight.substitutions.some((item) => item.from === 'Basmati rice' && item.to === 'Egyptian rice'));
  assert.ok(tight.total < roomy.total);
});

test('accepts the minimum budget it quotes, whatever the seed', () => {
  const { status, minimumBudget } = planner.generatePlan({ ...base, budget: 1 });
  assert.equal(status, 'over_budget');
  for (let seed = 1; seed <= 20; seed++) {
    assert.equal(planner.generatePlan({ ...base, budget: minimumBudget, seed }).status, 'ok');
  }
});

test('explains when no recipe matches or stock is too low', () => {
  assert.throws(() => planner.generatePlan({ ...base, mealsPerDay: 3, prefs: { allergies: ['gluten', 'egg'] } }), { code: 'NO_RECIPES' });
  const soupOnly = recipes.filter((recipe) => recipe.id === 202);
  assert.throws(() => planner.generatePlan({ ...base, recipes: soupOnly, products: withStock(4, 1), mealsPerDay: 1, budget: 200 }), { code: 'NOT_ENOUGH_STOCK' });
});

test('never asks for more packs than the store has', () => {
  const limited = withStock(8, 2);
  const plan = planner.generatePlan({ ...base, products: limited, budget: 200 });
  for (const item of plan.shoppingList) {
    assert.ok(item.packs <= limited.find((product) => product.id === item.productId).stock);
  }
});

test('uses food from the kitchen before buying more', () => {
  const plain = planner.generatePlan({ ...base, mealsPerDay: 1, recipes: recipes.filter((recipe) => recipe.id === 202 || recipe.id === 204) });
  const kitchen = [{ ingredientId: 4, quantity: 5000 }];
  const helped = planner.recalculate({ meals: plain.meals, recipes, ingredients, products, prefs: {}, householdSize: 4, kitchen });
  assert.ok(helped.total < plain.total);
  assert.equal(helped.fromKitchen[0].name, 'Red lentils');
  assert.ok(helped.kitchenSaves > 0);
});

test('prices every swap the same way as the final plan', () => {
  const plan = planner.generatePlan({ ...base, mealsPerDay: 1 });
  const settings = { recipes, ingredients, products, prefs: {}, householdSize: 4, subsMap: plan.subsMap };
  const [best] = planner.swapOptions({ meals: plan.meals, index: 0, currentTotal: plan.total, ...settings });
  const meals = plan.meals.map((meal, index) => (index === 0 ? { ...meal, recipeId: best.recipeId } : meal));
  near(planner.recalculate({ meals, ...settings }).total, best.newTotal);
});

test('plans a month and prices swaps the same way as the full shopping list', () => {
  const roomy = products.map((product) => ({ ...product, stock: product.stock && 500 }));
  const plan = planner.generatePlan({ ...base, products: roomy, days: 28, leftovers: true, budget: 230 });
  assert.equal(plan.meals.length, 56);
  const again = planner.recalculate({ meals: plan.meals, recipes, ingredients, products: roomy, prefs: {}, householdSize: 4, subsMap: plan.subsMap });
  near(again.total, plan.total);
  assert.throws(() => planner.generatePlan({ ...base, days: 29 }), { code: 'INVALID_INPUT' });
});

test('buys each ingredient where it is cheapest when there are several supermarkets', () => {
  const inStore = (supermarketId, offset, factor) => products.map((product) => ({ ...product, id: product.id + offset, supermarketId, price: product.price * factor(product) }));
  const two = [...inStore(1, 0, () => 1), ...inStore(2, 100, (product) => (product.ingredientId === 8 ? 0.5 : 2))];
  const plan = planner.generatePlan({ ...base, products: two });
  for (const item of plan.shoppingList) {
    assert.equal(item.supermarketId, item.ingredientId === 8 ? 2 : 1);
  }
});

test('follows the equipment, nutrition diets and halal', () => {
  const nutrition = { kcal: 650, protein: 30, carbs: 80 };
  const context = (prefs) => planner.createContext({ recipes, ingredients, products, prefs });
  const soup = { ...recipes.find((recipe) => recipe.id === 202), nutrition, equipment: ['oven', 'air_fryer'] };
  assert.equal(planner.isRecipeEligible(soup, context({ equipment: ['stove'] })), false);
  assert.equal(planner.isRecipeEligible(soup, context({ equipment: ['stove', 'air_fryer'] })), true);
  assert.equal(planner.isRecipeEligible(soup, context({ equipment: [] })), true);
  assert.equal(planner.isRecipeEligible(soup, context({ diet: 'healthy' })), true);
  assert.equal(planner.isRecipeEligible(soup, context({ diet: 'high-protein' })), true);
  assert.equal(planner.isRecipeEligible(soup, context({ diet: 'low-carb' })), false);
  assert.equal(planner.ingredientAllowed({ ...ingredients[0], halal: false }, { diet: 'halal' }), false);
});

test('never buys a product that contains an extra allergen', () => {
  const nutty = products.map((product) => (product.id === 2 ? { ...product, extraAllergens: ['nuts'] } : product));
  const context = planner.createContext({ recipes, ingredients, products: nutty, prefs: { allergies: ['nuts'] } });
  assert.equal(context.priceIndex.get(2).id, 13);
});
