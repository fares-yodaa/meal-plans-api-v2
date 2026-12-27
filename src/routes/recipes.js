const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const HttpError = require('../httpError');
const { isId, isWholeNumber } = require('../validation');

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
    (body.instructions || '').trim() || null
  ];
}

router.get('/', async (req, res) => {
  const search = req.query.search === undefined ? '' : req.query.search;

  if (typeof search !== 'string') {
    return res.status(400).json({ message: 'Search must be text.' });
  }

  const result = await pool.query(
    `SELECT r.*, COALESCE(a.allergens, '{}') AS allergens, COALESCE(a.ingredient_count, 0) AS ingredient_count
     FROM recipes r
     LEFT JOIN (
       SELECT ri.recipe_id, COUNT(DISTINCT i.id)::int AS ingredient_count,
              ARRAY_AGG(DISTINCT allergen ORDER BY allergen) FILTER (WHERE allergen IS NOT NULL) AS allergens
       FROM recipe_ingredients ri
       JOIN ingredients i ON i.id = ri.ingredient_id
       LEFT JOIN LATERAL UNNEST(i.allergens) AS allergen ON TRUE
       GROUP BY ri.recipe_id
     ) a ON a.recipe_id = r.id
     WHERE r.title ILIKE $1 OR r.category ILIKE $1 OR r.description ILIKE $1
     ORDER BY r.id`,
    ['%' + search.trim() + '%']
  );
  res.json({ recipes: result.rows });
});

router.get('/:id', checkId, async (req, res) => {
  const result = await pool.query('SELECT * FROM recipes WHERE id = $1', [Number(req.params.id)]);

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
  res.json({ recipe: { ...result.rows[0], ingredients: ingredients.rows } });
});

router.post('/', requireRole('admin'), validateRecipe, async (req, res) => {
  const recipe = await saveRecipe(async (client) => {
    const result = await client.query(
      `INSERT INTO recipes (title, description, category, image_url, cost_per_serving, meal_type, cuisine, prep_minutes, servings, instructions)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      recipeValues(req.body)
    );
    await saveIngredients(client, result.rows[0].id, req.body.ingredients);
    return result.rows[0];
  });
  res.status(201).json({ recipe });
});

router.put('/:id', requireRole('admin'), checkId, validateRecipe, async (req, res) => {
  const recipe = await saveRecipe(async (client) => {
    const result = await client.query(
      `UPDATE recipes SET title = $1, description = $2, category = $3, image_url = $4, cost_per_serving = $5,
              meal_type = $6, cuisine = $7, prep_minutes = $8, servings = $9, instructions = $10
       WHERE id = $11 RETURNING *`,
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
