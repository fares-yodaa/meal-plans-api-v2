const { askModel, AiModelError } = require('./aiModel');
const { createContext, eligibleRecipes, buildSlots, recipeCost, recalculate, poolFor, PlanError } = require('./planner');

const MAX_ATTEMPTS = 2;
const TIME_LIMIT_MS = 50000;

const INSTRUCTIONS = `You plan meals for a household in Jordan. You receive JSON with the household, the meals to fill, the recipes to choose from and the ingredients the supermarket sells.

Choose one recipe for every entry in "meals_to_fill".
- Only use recipe ids from "recipes". Breakfast entries need a recipe with meal_type "breakfast"; lunch and dinner need "main".
- Never use the same recipe twice on one day, and vary the recipes across the week. A dinner with double servings is also eaten for lunch the next day, so do not choose it again for that day.
- The shopper pays for whole packs. Recipes that share ingredients cost less together, because one pack covers several meals. Count the packs for the whole plan, with each meal's servings, and keep their total price within "budget_jod".
- Do not need more packs of an ingredient than "packs_in_stock".
- Use what is "already_at_home" first, because it is free.
- Prefer the favourite cuisines and proteins when there are any, and balance meat, legumes and vegetables.

If you are told that a plan was rejected, fix that problem and return a complete plan again.

Answer only with json in this format, using the day and slot from "meals_to_fill":
{"meals": [{"day": 1, "slot": "dinner", "recipe_id": 12}, {"day": 2, "slot": "dinner", "recipe_id": 7}]}`;

class AiPlanError extends Error {
  constructor(outcome, message) {
    super(message);
    this.outcome = outcome;
  }
}

// Allergies, diet and disliked food are applied here, before anything is sent, so they never leave the server.
function buildRequest({ days, mealsPerDay, householdSize, leftovers, budget, ...catalogue }) {
  const context = createContext(catalogue);
  const pools = eligibleRecipes(context);
  const slots = buildSlots(days, mealsPerDay, leftovers);
  const toFill = slots.filter((slot) => !slot.isLeftover);
  const neededTypes = new Set(toFill.map((slot) => poolFor(slot.slot)));
  const recipes = [...neededTypes].flatMap((type) => pools[type]);

  const feedsNextLunch = (slot) => slot.slot === 'dinner' && slots.some((other) => other.isLeftover && other.day === slot.day + 1);
  const usedIds = new Set();
  const recipeList = recipes.map((recipe) => {
    const ingredients = recipe.ingredients.map(({ ingredientId, quantity }) => {
      const id = context.subs.get(ingredientId) ?? ingredientId;
      usedIds.add(id);
      return { name: context.ingredientsById.get(id).name, amount_per_serving: Math.round((quantity / recipe.servings) * 100) / 100 };
    });
    const cost = recipeCost(recipe, householdSize, context);
    return {
      id: recipe.id,
      title: recipe.title,
      meal_type: recipe.mealType,
      cuisine: recipe.cuisine,
      proteins: recipe.proteins,
      minutes: recipe.prepMinutes,
      cost_for_household_jod: Number.isFinite(cost) ? cost : null,
      ingredients
    };
  });

  const ingredientList = [...usedIds].map((id) => {
    const ingredient = context.ingredientsById.get(id);
    const product = context.priceIndex.get(id);
    return {
      name: ingredient.name,
      unit: ingredient.baseUnit,
      pack_size: product?.packQty ?? null,
      pack_price_jod: product?.price ?? null,
      packs_in_stock: product?.stock ?? 0,
      ...(context.kitchen.has(id) && { already_at_home: context.kitchen.get(id) })
    };
  });

  return {
    slots,
    recipes,
    question: {
      household: { people: householdSize, budget_jod: budget, favourite_cuisines: catalogue.prefs.cuisines || [], favourite_proteins: catalogue.prefs.proteins || [] },
      meals_to_fill: toFill.map((slot) => ({ day: slot.day + 1, slot: slot.slot, servings: householdSize * (feedsNextLunch(slot) ? 2 : 1) })),
      recipes: recipeList,
      ingredients: ingredientList
    }
  };
}

// Checks the AI's answer against our own data and prices it with the normal planner code.
// Returns { plan } when it is safe to save, or { problem } to send back to the AI.
function checkAnswer(text, { slots, recipes }, request) {
  let answer;
  try {
    answer = JSON.parse(text);
  } catch {
    return { problem: 'The answer was not valid JSON.' };
  }
  if (!Array.isArray(answer?.meals)) {
    return { problem: 'The answer has no list of meals.' };
  }

  const allowed = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const chosen = new Map(answer.meals.map((meal) => [`${meal?.day}-${meal?.slot}`, meal?.recipe_id]));
  const toFill = slots.filter((slot) => !slot.isLeftover);
  if (answer.meals.length !== toFill.length || chosen.size !== toFill.length) {
    return { problem: `Fill each of the ${toFill.length} meals exactly once.` };
  }

  const meals = [];
  for (const slot of slots) {
    if (slot.isLeftover) {
      meals.push({ ...slot, recipeId: null });
      continue;
    }
    const label = `day ${slot.day + 1} ${slot.slot}`;
    const recipe = allowed.get(chosen.get(`${slot.day + 1}-${slot.slot}`));
    if (!recipe) {
      return { problem: `The recipe for ${label} is missing or not in the list.` };
    }
    if (recipe.mealType !== poolFor(slot.slot)) {
      return { problem: `${recipe.title} cannot be used for ${label}.` };
    }
    meals.push({ ...slot, recipeId: recipe.id });
  }
  for (const meal of meals.filter((item) => item.isLeftover)) {
    meal.recipeId = meals.find((item) => item.day === meal.day - 1 && item.slot === 'dinner').recipeId;
  }
  for (const [index, meal] of meals.entries()) {
    if (meals.findIndex((other) => other.day === meal.day && other.recipeId === meal.recipeId) !== index) {
      return { problem: `${allowed.get(meal.recipeId).title} is served twice on day ${meal.day + 1}. Leftover lunches repeat the dinner from the day before.` };
    }
  }

  try {
    const plan = recalculate({ meals, ...request });
    if (plan.total > request.budget) {
      return { problem: `The shopping list for that plan costs ${plan.total.toFixed(2)} JOD, but the budget is ${request.budget.toFixed(2)} JOD.` };
    }
    return { plan };
  } catch (error) {
    if (error instanceof PlanError) {
      return { problem: error.message };
    }
    throw error;
  }
}

// Asks the AI to choose the meals. A rejected answer is sent back once with the reason.
async function planWithAi(request) {
  const prepared = buildRequest(request);
  const signal = AbortSignal.timeout(TIME_LIMIT_MS);
  const messages = [
    { role: 'system', content: INSTRUCTIONS },
    { role: 'user', content: JSON.stringify(prepared.question) }
  ];
  let problem;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let text;
    try {
      text = await askModel(messages, signal);
    } catch (error) {
      if (error instanceof AiModelError) {
        throw new AiPlanError('failed', error.message);
      }
      throw error;
    }

    const checked = checkAnswer(text, prepared, request);
    if (checked.plan) {
      return checked.plan;
    }
    problem = checked.problem;
    if (text.trim()) {
      messages.push(
        { role: 'assistant', content: text },
        { role: 'user', content: `That plan was rejected: ${problem} Return a complete plan as json that fixes this.` }
      );
    }
  }
  throw new AiPlanError('rejected', problem);
}

module.exports = { planWithAi, AiPlanError };
