const { isId, isWholeNumber, isMoney, isText } = require('./validation');

const ALLERGENS = ['gluten', 'dairy', 'egg', 'nuts', 'sesame', 'fish', 'soy'];
const DIETS = ['none', 'vegetarian', 'vegan', 'pescatarian'];
const CUISINES = ['Jordanian', 'Levantine', 'Palestinian', 'Gulf', 'Italian', 'International'];

function isListOf(value, allowed) {
  return Array.isArray(value) && value.length <= allowed.length && value.every((item) => allowed.includes(item));
}

// Checks the household questions. Returns { error } or { answers }.
function readAnswers(body) {
  const { people, budget, days, meals_per_day, diet, supermarket_id } = body;
  const { allergies = [], disliked = [], cuisines = [], max_prep_minutes = 90, leftovers = false, use_kitchen = false, use_ai = false } = body;

  if (!isWholeNumber(people, 1, 12)) return { error: 'Number of people must be a whole number between 1 and 12.' };
  if (!isMoney(budget, 1, 10000)) return { error: 'Budget must be between 1 and 10000 JOD with at most two decimal places.' };
  if (!isWholeNumber(days, 1, 7)) return { error: 'Days must be between 1 and 7.' };
  if (!isWholeNumber(meals_per_day, 1, 3)) return { error: 'Meals per day must be 1, 2 or 3.' };
  if (!DIETS.includes(diet)) return { error: 'Please choose a diet from the list.' };
  if (!isListOf(allergies, ALLERGENS)) return { error: 'Please choose allergies from the list.' };
  if (!isListOf(cuisines, CUISINES)) return { error: 'Please choose cuisines from the list.' };
  if (!Array.isArray(disliked) || disliked.length > 20 || !disliked.every((item) => isText(item, 2, 40))) {
    return { error: 'List up to 20 disliked foods, each between 2 and 40 characters.' };
  }
  if (!isWholeNumber(max_prep_minutes, 10, 240)) return { error: 'Cooking time must be between 10 and 240 minutes.' };
  if (![leftovers, use_kitchen, use_ai].every((value) => typeof value === 'boolean')) {
    return { error: 'Leftovers, kitchen and AI choices must be true or false.' };
  }
  if (!isId(supermarket_id)) return { error: 'Please choose a supermarket.' };

  return {
    answers: {
      people, budget, days, meals_per_day, diet, allergies, cuisines, max_prep_minutes, leftovers, use_kitchen, use_ai, supermarket_id,
      disliked: disliked.map((item) => item.trim())
    }
  };
}

module.exports = { readAnswers, ALLERGENS, DIETS, CUISINES };
