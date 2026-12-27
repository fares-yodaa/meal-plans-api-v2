const pool = require('../db');
const HttpError = require('../httpError');
const { generatePlan, recalculate, swapOptions, missingIngredients, poolFor, PlanError } = require('./planner');
const { planWithAi, AiPlanError } = require('./aiPlanner');
const { isConfigured } = require('./aiModel');
const { reserveRequest, finishRequest } = require('./aiLimit');

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const COPY_SUFFIX = ' (new)';
const MAX_NAME = 200;

const round = (value) => Math.round(value * 100) / 100;

// Runs planner code and turns its errors into clear 4xx responses.
function planning(action) {
  try {
    return action();
  } catch (error) {
    if (error instanceof PlanError) {
      throw new HttpError(422, error.message, { code: error.code });
    }
    throw error;
  }
}

// Loads recipes, ingredients and one store's products in the shape the planner uses.
// With a planId, the packs that plan already contains stay available even if they have sold out since.
async function loadCatalogue(supermarketId, planId = null) {
  const [ingredients, recipes, recipeIngredients, products] = await Promise.all([
    pool.query('SELECT id, name, category, unit, allergens, animal, substitute_id FROM ingredients'),
    pool.query('SELECT id, title, category, meal_type, cuisine, prep_minutes, servings FROM recipes ORDER BY id'),
    pool.query('SELECT recipe_id, ingredient_id, quantity FROM recipe_ingredients'),
    pool.query(
      `SELECT p.id, p.ingredient_id, p.name, i.category, p.pack_label, p.pack_size, p.price,
              GREATEST(p.stock, COALESCE(planned.packs, 0))::int AS stock
       FROM products p
       JOIN ingredients i ON i.id = p.ingredient_id
       JOIN supermarkets s ON s.id = p.supermarket_id AND s.status = 'active'
       LEFT JOIN (
         SELECT product_id, SUM(packs) AS packs FROM shopping_items WHERE plan_id = $2 GROUP BY product_id
       ) planned ON planned.product_id = p.id
       WHERE p.supermarket_id = $1`,
      [supermarketId, planId]
    )
  ]);

  const byRecipe = new Map();
  for (const item of recipeIngredients.rows) {
    if (!byRecipe.has(item.recipe_id)) {
      byRecipe.set(item.recipe_id, []);
    }
    byRecipe.get(item.recipe_id).push({ ingredientId: item.ingredient_id, quantity: item.quantity });
  }

  return {
    ingredients: ingredients.rows.map((i) => ({ id: i.id, name: i.name, baseUnit: i.unit, allergens: i.allergens, animal: i.animal, substituteId: i.substitute_id })),
    recipes: recipes.rows
      .filter((r) => byRecipe.has(r.id))
      .map((r) => ({ id: r.id, title: r.title, category: r.category, mealType: r.meal_type, cuisine: r.cuisine, prepMinutes: r.prep_minutes, servings: r.servings, ingredients: byRecipe.get(r.id) })),
    products: products.rows.map((p) => ({ id: p.id, ingredientId: p.ingredient_id, name: p.name, category: p.category, packLabel: p.pack_label, packQty: p.pack_size, price: p.price, stock: p.stock }))
  };
}

async function activeStore(id) {
  const result = await pool.query("SELECT id, name, branch, city FROM supermarkets WHERE id = $1 AND status = 'active'", [id]);
  if (result.rows.length === 0) {
    throw new HttpError(400, 'Please choose an available supermarket.');
  }
  return result.rows[0];
}

async function loadKitchen(userId) {
  const result = await pool.query('SELECT ingredient_id, quantity FROM kitchen_items WHERE user_id = $1', [userId]);
  return result.rows.map((item) => ({ ingredientId: item.ingredient_id, quantity: item.quantity }));
}

function plannerPrefs(answers) {
  return {
    allergies: answers.allergies,
    diet: answers.diet,
    disliked: answers.disliked,
    maxPrepMinutes: answers.max_prep_minutes,
    cuisines: answers.cuisines
  };
}

async function saveMealsAndItems(client, planId, meals, items, checkedProducts = new Set()) {
  await client.query('DELETE FROM plan_meals WHERE plan_id = $1', [planId]);
  await client.query('DELETE FROM shopping_items WHERE plan_id = $1', [planId]);
  for (const meal of meals) {
    await client.query(
      'INSERT INTO plan_meals (plan_id, recipe_id, day_of_week, slot, servings, cost, is_leftover) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [planId, meal.recipeId, DAYS[meal.day], meal.slot, meal.servings, meal.cost, meal.isLeftover]
    );
  }
  for (const item of items) {
    await client.query(
      `INSERT INTO shopping_items (plan_id, ingredient_id, product_id, product_name, category, pack_label, packs, unit_price, line_cost, checked)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [planId, item.ingredientId, item.productId, item.productName, item.category, item.packLabel, item.packs, item.unitPrice, item.lineCost, checkedProducts.has(item.productId)]
    );
  }
}

function defaultName() {
  return 'Week of ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

const FALLBACK_NOTES = {
  off: 'AI plans are not set up yet, so the EatEase planner chose these meals.',
  limit: 'The daily limit for AI plans has been reached, so the EatEase planner chose these meals.',
  failed: 'The AI could not make this plan, so the EatEase planner chose these meals.',
  rejected: 'The AI plan did not pass our budget and stock checks, so the EatEase planner chose these meals.'
};

// Tries the AI first. Whatever goes wrong, the plan from the normal planner is used instead.
async function chooseMeals(userId, request, plannerPlan, useAi) {
  const fallback = (reason) => ({ plan: plannerPlan, source: 'planner', note: FALLBACK_NOTES[reason] });
  if (!useAi) {
    return { plan: plannerPlan, source: 'planner', note: null };
  }
  if (!isConfigured()) {
    return fallback('off');
  }
  const requestId = await reserveRequest(userId);
  if (!requestId) {
    return fallback('limit');
  }

  try {
    const plan = await planWithAi(request);
    await finishRequest(requestId, 'accepted');
    return { plan, source: 'ai', note: null };
  } catch (error) {
    const outcome = error instanceof AiPlanError ? error.outcome : 'failed';
    console.error('AI plan not used:', error.message);
    await finishRequest(requestId, outcome);
    return fallback(outcome);
  }
}

async function createPlan(userId, answers, { name, seed } = {}) {
  const store = await activeStore(answers.supermarket_id);
  const catalogue = await loadCatalogue(store.id);
  const kitchen = answers.use_kitchen ? await loadKitchen(userId) : [];
  const request = {
    ...catalogue,
    kitchen,
    prefs: plannerPrefs(answers),
    budget: answers.budget,
    days: answers.days,
    mealsPerDay: answers.meals_per_day,
    householdSize: answers.people,
    leftovers: answers.leftovers
  };

  const plannerPlan = planning(() => generatePlan({ ...request, seed }));
  if (plannerPlan.status === 'over_budget') {
    throw new HttpError(422, `The cheapest plan we can build at ${store.name} costs ${plannerPlan.total.toFixed(2)} JOD. Raise your budget to at least ${plannerPlan.minimumBudget} JOD, plan fewer meals or try another supermarket.`, {
      code: 'BUDGET_TOO_LOW',
      minimum_budget: plannerPlan.minimumBudget
    });
  }
  const { plan, source, note } = await chooseMeals(userId, request, plannerPlan, answers.use_ai);

  return pool.transaction(async (client) => {
    const result = await client.query(
      `INSERT INTO meal_plans (user_id, name, budget, people, source, source_note, supermarket_id, answers, substitutions, kitchen, kitchen_used, kitchen_saving, shopping_total)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`,
      [
        userId, (name || defaultName()).slice(0, MAX_NAME), answers.budget, answers.people, source, note, store.id, answers,
        JSON.stringify(plan.subsMap), JSON.stringify(kitchen), JSON.stringify(plan.fromKitchen), plan.kitchenSaves, plan.total
      ]
    );
    await saveMealsAndItems(client, result.rows[0].id, plan.meals, plan.shoppingList);
    return result.rows[0];
  });
}

async function findReplacements(plan) {
  const replacements = [];
  if (!plan.substitutions || plan.substitutions.length === 0) {
    return replacements;
  }
  const ingredients = await pool.query('SELECT id, name FROM ingredients');
  const used = await pool.query(
    `SELECT DISTINCT pm.recipe_id, ri.ingredient_id
     FROM plan_meals pm
     JOIN recipe_ingredients ri ON ri.recipe_id = pm.recipe_id
     WHERE pm.plan_id = $1`,
    [plan.id]
  );
  for (const [originalId, replacementId] of plan.substitutions) {
    const original = ingredients.rows.find((item) => item.id === originalId);
    const replacement = ingredients.rows.find((item) => item.id === replacementId);
    if (!original || !replacement) {
      continue;
    }
    for (const item of used.rows) {
      if (item.ingredient_id === originalId) {
        replacements.push({ recipe_id: item.recipe_id, original: original.name, replacement: replacement.name });
      }
    }
  }
  return replacements;
}

async function planDetails(plan) {
  const [meals, items, store] = await Promise.all([
    pool.query(
      `SELECT pm.id, pm.plan_id, pm.recipe_id, pm.day_of_week, pm.slot, pm.servings, pm.cost, pm.is_leftover,
              r.title, r.category, r.image_url, r.cost_per_serving, r.prep_minutes
       FROM plan_meals pm
       JOIN recipes r ON r.id = pm.recipe_id
       WHERE pm.plan_id = $1
       ORDER BY array_position($2::varchar[], pm.day_of_week), array_position($3::varchar[], pm.slot), pm.id`,
      [plan.id, DAYS, ['breakfast', 'lunch', 'dinner']]
    ),
    pool.query('SELECT * FROM shopping_items WHERE plan_id = $1 ORDER BY category, product_name', [plan.id]),
    pool.query('SELECT id, name, branch, city, status FROM supermarkets WHERE id = $1', [plan.supermarket_id])
  ]);
  return {
    plan,
    supermarket: store.rows[0] || null,
    meals: meals.rows,
    shopping_items: items.rows,
    replacements: await findReplacements(plan),
    total_cost: plan.shopping_total,
    remaining_budget: round(plan.budget - plan.shopping_total)
  };
}

function assertCanChange(plan) {
  if (plan.kitchen_taken_at) {
    throw new HttpError(409, 'This plan has already used food from your kitchen, so its meals can no longer be changed.');
  }
}

// Everything the planner needs to price a saved plan again.
async function loadSavedPlan(plan) {
  const details = await planDetails(plan);
  return {
    details,
    meals: details.meals.map((meal) => ({ id: meal.id, day: DAYS.indexOf(meal.day_of_week), slot: meal.slot, recipeId: meal.recipe_id, servings: meal.servings, isLeftover: meal.is_leftover })),
    settings: {
      prefs: plannerPrefs(plan.answers),
      householdSize: plan.people,
      subsMap: plan.substitutions,
      kitchen: plan.kitchen
    }
  };
}

async function loadForSwap(plan, mealId) {
  assertCanChange(plan);
  const saved = await loadSavedPlan(plan);
  if (saved.details.supermarket?.status !== 'active') {
    throw new HttpError(422, 'The supermarket for this plan is not available right now, so meals cannot be swapped.');
  }
  const index = saved.meals.findIndex((meal) => meal.id === mealId);
  if (index < 0) {
    throw new HttpError(404, 'Meal not found.');
  }
  if (saved.meals[index].isLeftover) {
    throw new HttpError(400, 'Leftovers follow the dinner from the day before. Swap that dinner instead.');
  }
  return { ...saved, index, catalogue: await loadCatalogue(plan.supermarket_id, plan.id) };
}

async function getSwapOptions(plan, mealId) {
  const { meals, index, catalogue, settings } = await loadForSwap(plan, mealId);
  const options = planning(() => swapOptions({ meals, index, currentTotal: plan.shopping_total, ...catalogue, ...settings }));
  return options.map((option) => ({
    recipe_id: option.recipeId,
    title: option.title,
    prep_minutes: option.prepMinutes,
    new_total: option.newTotal,
    difference: option.delta,
    within_budget: option.newTotal <= plan.budget
  }));
}

async function saveRecalculated(plan, supermarketId, result, checkedProducts) {
  return pool.transaction(async (client) => {
    const updated = await client.query(
      `UPDATE meal_plans SET supermarket_id = $1, shopping_total = $2, substitutions = $3, kitchen_used = $4, kitchen_saving = $5
       WHERE id = $6 AND kitchen_taken_at IS NULL RETURNING *`,
      [supermarketId, result.total, JSON.stringify(result.subsMap), JSON.stringify(result.fromKitchen), result.kitchenSaves, plan.id]
    );
    if (updated.rows.length === 0) {
      throw new HttpError(409, 'This plan changed while you were editing it. Refresh the page and try again.');
    }
    await saveMealsAndItems(client, plan.id, result.meals, result.shoppingList, checkedProducts);
    return updated.rows[0];
  });
}

function assertWithinBudget(total, budget, action) {
  if (total > budget) {
    throw new HttpError(400, `${action} would bring the plan total to ${total.toFixed(2)} JOD, which exceeds your budget of ${budget.toFixed(2)} JOD.`);
  }
}

async function swapMeal(plan, mealId, recipeId) {
  const { details, meals, index, catalogue, settings } = await loadForSwap(plan, mealId);
  const recipe = catalogue.recipes.find((item) => item.id === recipeId);
  if (!recipe) {
    throw new HttpError(404, 'Recipe not found.');
  }
  if (recipe.mealType !== poolFor(meals[index].slot)) {
    throw new HttpError(400, `${recipe.title} cannot be used for ${meals[index].slot}.`);
  }
  if (meals.some((meal, i) => i !== index && meal.day === meals[index].day && meal.recipeId === recipeId)) {
    throw new HttpError(400, `${recipe.title} is already planned for that day.`);
  }

  meals[index].recipeId = recipeId;
  const result = planning(() => recalculate({ meals, ...catalogue, ...settings }));
  assertWithinBudget(result.total, plan.budget, 'This swap');
  const checked = new Set(details.shopping_items.filter((item) => item.checked).map((item) => item.product_id));
  return saveRecalculated(plan, plan.supermarket_id, result, checked);
}

// Prices the same meals at one store: { result } when it can supply them, { reason } when it cannot.
async function priceAtStore(storeId, plan, { meals, settings }) {
  const catalogue = await loadCatalogue(storeId, plan.id);
  try {
    return { result: recalculate({ meals, ...catalogue, ...settings }) };
  } catch (error) {
    if (!(error instanceof PlanError)) {
      throw error;
    }
    const missing = missingIngredients({ meals, ...catalogue, ...settings });
    if (missing.length === 0) {
      return { reason: error.message };
    }
    const others = missing.length > 3 ? ` and ${missing.length - 3} more` : '';
    return { reason: 'Not enough in stock: ' + missing.slice(0, 3).join(', ') + others };
  }
}

async function compareStores(plan) {
  const saved = await loadSavedPlan(plan);
  const stores = await pool.query("SELECT id, name, branch, city FROM supermarkets WHERE status = 'active' ORDER BY name");
  const options = await Promise.all(stores.rows.map(async (store) => {
    const { result, reason } = await priceAtStore(store.id, plan, saved);
    return {
      ...store,
      is_current: store.id === plan.supermarket_id,
      total: result ? result.total : null,
      within_budget: Boolean(result) && result.total <= plan.budget,
      reason: reason || null
    };
  }));
  return options.sort((a, b) => (a.total ?? Infinity) - (b.total ?? Infinity));
}

async function moveToStore(plan, supermarketId) {
  assertCanChange(plan);
  const store = await activeStore(supermarketId);
  if (store.id === plan.supermarket_id) {
    throw new HttpError(400, `This plan already uses ${store.name}.`);
  }
  const { result, reason } = await priceAtStore(store.id, plan, await loadSavedPlan(plan));
  if (!result) {
    throw new HttpError(422, `${store.name} cannot supply this plan. ${reason}`);
  }
  assertWithinBudget(result.total, plan.budget, `Moving to ${store.name}`);
  return saveRecalculated(plan, store.id, result);
}

// Takes the food this plan uses out of the shopper's kitchen. The row lock stops a double click taking it twice.
async function takeKitchenFood(plan) {
  return pool.transaction(async (client) => {
    const current = (await client.query('SELECT * FROM meal_plans WHERE id = $1 FOR UPDATE', [plan.id])).rows[0];
    if (!current) {
      throw new HttpError(404, 'Plan not found.');
    }
    if (current.kitchen_taken_at) {
      throw new HttpError(409, 'The food for this plan has already been taken out of your kitchen.');
    }
    if (current.kitchen_used.length === 0) {
      throw new HttpError(400, 'This plan does not use anything from your kitchen.');
    }
    for (const { ingredientId, quantity } of current.kitchen_used) {
      await client.query('DELETE FROM kitchen_items WHERE user_id = $1 AND ingredient_id = $2 AND quantity <= $3', [plan.user_id, ingredientId, quantity]);
      await client.query('UPDATE kitchen_items SET quantity = quantity - $3 WHERE user_id = $1 AND ingredient_id = $2', [plan.user_id, ingredientId, quantity]);
    }
    const updated = await client.query('UPDATE meal_plans SET kitchen_taken_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING *', [plan.id]);
    return updated.rows[0];
  });
}

function copyName(name) {
  const original = name.endsWith(COPY_SUFFIX) ? name.slice(0, -COPY_SUFFIX.length) : name;
  return original.slice(0, MAX_NAME - COPY_SUFFIX.length) + COPY_SUFFIX;
}

async function regeneratePlan(plan) {
  if (!plan.supermarket_id) {
    throw new HttpError(422, 'The supermarket for this plan no longer exists. Please make a new plan.');
  }
  const answers = { ...plan.answers, budget: plan.budget, supermarket_id: plan.supermarket_id };
  return createPlan(plan.user_id, answers, { name: copyName(plan.name) });
}

module.exports = { DAYS, createPlan, planDetails, getSwapOptions, swapMeal, compareStores, moveToStore, takeKitchenFood, regeneratePlan };
