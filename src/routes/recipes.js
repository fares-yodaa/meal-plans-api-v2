const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const HttpError = require('../httpError');
const { isId, isWholeNumber } = require('../validation');
const { isListOf, EQUIPMENT } = require('../answers');
const { logActivity } = require('../services/activity');

const router = express.Router();

router.use(requireAuth);

function checkId(req, res, next) {
  const id = Number(req.params.id);

  if (!/^[0-9]+$/.test(req.params.id) || !Number.isInteger(id) || id < 1 || id > 2147483647) {
    return res.status(400).json({ message: 'Invalid recipe ID.' });
  }
  next();
}

function validateRecipe(req, res, next) {
  const body = req.body || {};
  const { title, description, category, image_url, cost_per_serving } = body;

  if (typeof title !== 'string' || !title.trim() || title.trim().length > 200) {
    return res.status(400).json({ message: 'Title is required and must be 200 characters or fewer.' });
  }
  if (typeof cost_per_serving !== 'number' || !Number.isFinite(cost_per_serving) || cost_per_serving < 0 || cost_per_serving > 99999999.99) {
    return res.status(400).json({ message: 'Cost per serving must be a number between 0 and 99999999.99.' });
  }
  if (!/^\d+(\.\d{1,2})?$/.test(String(cost_per_serving).trim())) {
    return res.status(400).json({ error: 'Cost per serving can have at most two decimal places' });
  }
  for (const field of [description, category, image_url]) {
    if (field != null && typeof field !== 'string') {
      return res.status(400).json({ message: 'Description, category and image URL must be text.' });
    }
  }
  if (category && category.trim().length > 100) {
    return res.status(400).json({ message: 'Category must be 100 characters or fewer.' });
  }
  if (!['breakfast', 'main'].includes(body.meal_type ?? 'main')) {
    return res.status(400).json({ message: 'Meal type must be breakfast or main.' });
  }
  if (!isWholeNumber(body.prep_minutes ?? 30, 1, 600)) {
    return res.status(400).json({ message: 'Cooking time must be a whole number between 1 and 600 minutes.' });
  }
  if (!isWholeNumber(body.servings ?? 4, 1, 20)) {
    return res.status(400).json({ message: 'Servings must be a whole number between 1 and 20.' });
  }
  if (body.cuisine != null && (typeof body.cuisine !== 'string' || body.cuisine.trim().length > 40)) {
    return res.status(400).json({ message: 'Cuisine must be 40 characters or fewer.' });
  }
  if (body.instructions != null && (typeof body.instructions !== 'string' || body.instructions.length > 5000)) {
    return res.status(400).json({ message: 'Steps must be 5000 characters or fewer.' });
  }
  if (!isListOf(body.equipment ?? [], EQUIPMENT)) {
    return res.status(400).json({ message: 'Please choose kitchen equipment from the list.' });
  }
  if (body.ingredients !== undefined && !validIngredients(body.ingredients)) {
    return res.status(400).json({ message: 'Each ingredient needs an amount above 0 and can only be listed once.' });
  }
  next();
}

function validIngredients(list) {
  return Array.isArray(list)
    && list.length <= 40
    && list.every((item) => item && isId(item.ingredient_id) && typeof item.quantity === 'number' && item.quantity >= 0.01 && item.quantity <= 100000)
    && new Set(list.map((item) => item.ingredient_id)).size === list.length;
}

async function saveIngredients(client, recipeId, list) {
  if (list === undefined) {
    return;
  }
  await client.query('DELETE FROM recipe_ingredients WHERE recipe_id = $1', [recipeId]);
  for (const item of list) {
    await client.query(
      'INSERT INTO recipe_ingredients (recipe_id, ingredient_id, quantity) VALUES ($1, $2, $3)',
      [recipeId, item.ingredient_id, item.quantity]
    );
  }
}

function saveRecipe(action) {
  return pool.transaction(action).catch((error) => {
    if (error.code === '23503') {
      throw new HttpError(400, 'One of the ingredients does not exist.');
    }
    throw error;
  });
}

function recipeValues(body) {
  return [
    body.title.trim(),
    (body.description || '').trim() || null,
    (body.category || '').trim() || null,
    (body.image_url || '').trim() || null,
    body.cost_per_serving,
    body.meal_type ?? 'main',
    (body.cuisine || '').trim() || null,
    body.prep_minutes ?? 30,
    body.servings ?? 4,
    (body.instructions || '').trim() || null,
    body.equipment ?? []
  ];
}

router.get('/', async (req, res) => {
  const search = req.query.search === undefined ? '' : req.query.search;

  if (typeof search !== 'string') {
    return res.status(400).json({ message: 'Search must be text.' });
  }

  const result = await pool.query(
    `SELECT r.*, sr.recipe_id IS NOT NULL AS is_saved, COALESCE(a.allergens, '{}') AS allergens, COALESCE(a.ingredient_count, 0) AS ingredient_count,
            COALESCE(a.is_vegetarian, FALSE) AS is_vegetarian
     FROM recipes r
     LEFT JOIN (
       SELECT ri.recipe_id, COUNT(DISTINCT i.id)::int AS ingredient_count, BOOL_AND(i.animal NOT IN ('meat', 'fish')) AS is_vegetarian,
              ARRAY_AGG(DISTINCT allergen ORDER BY allergen) FILTER (WHERE allergen IS NOT NULL) AS allergens
       FROM recipe_ingredients ri
       JOIN ingredients i ON i.id = ri.ingredient_id
       LEFT JOIN LATERAL UNNEST(i.allergens) AS allergen ON TRUE
       GROUP BY ri.recipe_id
     ) a ON a.recipe_id = r.id
     LEFT JOIN saved_recipes sr ON sr.recipe_id = r.id AND sr.user_id = $2
     WHERE (r.title ILIKE $1 OR r.category ILIKE $1 OR r.description ILIKE $1)
       AND (r.status = 'approved' OR $3 OR r.submitted_by = $2)
     ORDER BY r.id`,
    ['%' + search.trim() + '%', req.user.id, req.user.role === 'admin']
  );
  res.json({ recipes: result.rows });
});

router.get('/:id', checkId, async (req, res) => {
  const result = await pool.query(
    `SELECT r.*, sr.recipe_id IS NOT NULL AS is_saved
     FROM recipes r
     LEFT JOIN saved_recipes sr ON sr.recipe_id = r.id AND sr.user_id = $2
     WHERE r.id = $1 AND (r.status = 'approved' OR $3 OR r.submitted_by = $2)`,
    [Number(req.params.id), req.user.id, req.user.role === 'admin']
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Recipe not found.' });
  }

  const ingredients = await pool.query(
    `SELECT i.id AS ingredient_id, i.name, i.unit, i.allergens, ri.quantity
     FROM recipe_ingredients ri
     JOIN ingredients i ON i.id = ri.ingredient_id
     WHERE ri.recipe_id = $1
     ORDER BY i.category, i.name`,
    [result.rows[0].id]
  );
  const nutrition = await pool.query(
    `SELECT ROUND(SUM(i.kcal * ri.quantity) / $2)::int AS kcal, ROUND(SUM(i.protein_g * ri.quantity) / $2)::int AS protein,
            ROUND(SUM(i.carbs_g * ri.quantity) / $2)::int AS carbs
     FROM recipe_ingredients ri
     JOIN ingredients i ON i.id = ri.ingredient_id
     WHERE ri.recipe_id = $1`,
    [result.rows[0].id, result.rows[0].servings]
  );
  res.json({ recipe: { ...result.rows[0], ingredients: ingredients.rows, nutrition: ingredients.rows.length > 0 ? nutrition.rows[0] : null } });
});

// Recipes from an admin are published at once. A supermarket suggests one, and an admin approves it first.
router.post('/', requireRole('admin', 'supermarket'), validateRecipe, async (req, res) => {
  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && !req.body.ingredients?.length) {
    return res.status(400).json({ message: 'Add at least one ingredient, so the recipe can be used in plans.' });
  }
  const recipe = await saveRecipe(async (client) => {
    const result = await client.query(
      `INSERT INTO recipes (title, description, category, image_url, cost_per_serving, meal_type, cuisine, prep_minutes, servings, instructions, equipment, source, status, submitted_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING *`,
      [...recipeValues(req.body), isAdmin && req.body.source === 'themealdb' ? 'themealdb' : 'manual', isAdmin ? 'approved' : 'pending', req.user.id]
    );
    await saveIngredients(client, result.rows[0].id, req.body.ingredients);
    return result.rows[0];
  });
  await logActivity(req.user.id, `${isAdmin ? 'added' : 'suggested'} the recipe ${recipe.title}`);
  res.status(201).json({ recipe });
});

// Approves or rejects a suggested recipe. An approved recipe may be in plans, so it can no longer be rejected.
router.patch('/:id/status', requireRole('admin'), checkId, async (req, res) => {
  const { status } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status must be approved or rejected.' });
  }
  const result = await pool.query(
    "UPDATE recipes SET status = $1 WHERE id = $2 AND status <> 'approved' RETURNING *",
    [status, Number(req.params.id)]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'This recipe is not waiting for approval.' });
  }
  await logActivity(req.user.id, `${status} the recipe ${result.rows[0].title}`);
  res.json({ recipe: result.rows[0] });
});

router.put('/:id/save', requireRole('shopper'), checkId, async (req, res) => {
  const result = await pool.query(
    `INSERT INTO saved_recipes (user_id, recipe_id) SELECT $1, id FROM recipes WHERE id = $2 AND status = 'approved'
     ON CONFLICT (user_id, recipe_id) DO UPDATE SET created_at = saved_recipes.created_at RETURNING recipe_id`,
    [req.user.id, Number(req.params.id)]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Recipe not found.' });
  }
  res.json({ is_saved: true });
});

router.delete('/:id/save', requireRole('shopper'), checkId, async (req, res) => {
  await pool.query('DELETE FROM saved_recipes WHERE user_id = $1 AND recipe_id = $2', [req.user.id, Number(req.params.id)]);
  res.json({ is_saved: false });
});

router.put('/:id', requireRole('admin'), checkId, validateRecipe, async (req, res) => {
  const recipe = await saveRecipe(async (client) => {
    const result = await client.query(
      `UPDATE recipes SET title = $1, description = $2, category = $3, image_url = $4, cost_per_serving = $5,
              meal_type = $6, cuisine = $7, prep_minutes = $8, servings = $9, instructions = $10, equipment = $11
       WHERE id = $12 RETURNING *`,
      [...recipeValues(req.body), Number(req.params.id)]
    );
    if (result.rows.length === 0) {
      throw new HttpError(404, 'Recipe not found.');
    }
    await saveIngredients(client, result.rows[0].id, req.body.ingredients);
    return result.rows[0];
  });
  res.json({ recipe });
});

router.delete('/:id', requireRole('admin'), checkId, async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM recipes WHERE id = $1 RETURNING id', [Number(req.params.id)]);

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Recipe not found.' });
    }
    res.json({ deleted: true });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({ error: 'Cannot delete this recipe because it is used in a meal plan' });
    }
    throw err;
  }
});

module.exports = router;
