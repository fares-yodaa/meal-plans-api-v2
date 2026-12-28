const { isId, isWholeNumber, isMoney, isText } = require('./validation');

const ALLERGENS = ['gluten', 'dairy', 'egg', 'nuts', 'sesame', 'fish', 'shellfish', 'soy'];
const DIETS = ['none', 'vegetarian', 'vegan', 'pescatarian', 'halal', 'healthy', 'low-carb', 'high-protein'];
const PROTEINS = ['chicken', 'beef', 'lamb', 'fish', 'eggs', 'vegetarian'];
const EQUIPMENT = ['stove', 'oven', 'microwave', 'air_fryer'];
const LONG_PLANS = [14, 28];
const CUISINES = ['Jordanian', 'Levantine', 'Palestinian', 'Gulf', 'Italian', 'International'];

function isListOf(value, allowed) {
  return Array.isArray(value) && value.length <= allowed.length && value.every((item) => allowed.includes(item));
}

// Checks the household questions. Returns { error } or { answers }.
function readAnswers(body) {
  const { people, budget, days, meals_per_day, diet, supermarket_id } = body;
  const { allergies = [], disliked = [], cuisines = [], proteins = [], equipment = [], max_prep_minutes = 90, leftovers = false, use_kitchen = false, use_ai = false, city = null } = body;

  if (!isWholeNumber(people, 1, 12)) return { error: 'Number of people must be a whole number between 1 and 12.' };
  if (!isMoney(budget, 1, 10000)) return { error: 'Budget must be between 1 and 10000 JOD with at most two decimal places.' };
  if (!isWholeNumber(days, 1, 7) && !LONG_PLANS.includes(days)) return { error: 'Plan 1 to 7 days, two weeks (14) or one month (28).' };
  if (!isWholeNumber(meals_per_day, 1, 3)) return { error: 'Meals per day must be 1, 2 or 3.' };
  if (!DIETS.includes(diet)) return { error: 'Please choose a diet from the list.' };
  if (!isListOf(allergies, ALLERGENS)) return { error: 'Please choose allergies from the list.' };
  if (!isListOf(cuisines, CUISINES)) return { error: 'Please choose cuisines from the list.' };
  if (!isListOf(proteins, PROTEINS)) return { error: 'Please choose proteins from the list.' };
  if (!isListOf(equipment, EQUIPMENT)) return { error: 'Please choose kitchen equipment from the list.' };
  if (!Array.isArray(disliked) || disliked.length > 20 || !disliked.every((item) => isText(item, 2, 40))) {
    return { error: 'List up to 20 disliked foods, each between 2 and 40 characters.' };
  }
  if (!isWholeNumber(max_prep_minutes, 10, 240)) return { error: 'Cooking time must be between 10 and 240 minutes.' };
  if (![leftovers, use_kitchen, use_ai].every((value) => typeof value === 'boolean')) {
    return { error: 'Leftovers, kitchen and AI choices must be true or false.' };
  }
  // Without a supermarket, the plan can buy from every supermarket in the city, or in all cities.
  if (supermarket_id !== null && !isId(supermarket_id)) return { error: 'Please choose a supermarket.' };
  if (city !== null && !isText(city, 2, 60)) return { error: 'City must be between 2 and 60 characters.' };

  return {
    answers: {
      people, budget, days, meals_per_day, diet, allergies, cuisines, proteins, equipment, max_prep_minutes, leftovers, use_kitchen, use_ai, supermarket_id, city: city && city.trim(),
      disliked: disliked.map((item) => item.trim())
    }
  };
}

module.exports = { readAnswers, isListOf, ALLERGENS, EQUIPMENT };
