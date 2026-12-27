const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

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
  next();
}

function recipeValues(body) {
  return [
    body.title.trim(),
    (body.description || '').trim() || null,
    (body.category || '').trim() || null,
    (body.image_url || '').trim() || null,
    body.cost_per_serving
  ];
}

router.get('/', async (req, res) => {
  const search = req.query.search === undefined ? '' : req.query.search;

  if (typeof search !== 'string') {
    return res.status(400).json({ message: 'Search must be text.' });
  }

  const result = await pool.query(
    'SELECT * FROM recipes WHERE title ILIKE $1 OR category ILIKE $1 OR description ILIKE $1 ORDER BY id',
    ['%' + search.trim() + '%']
  );
  res.json({ recipes: result.rows });
});

router.get('/:id', checkId, async (req, res) => {
  const result = await pool.query('SELECT * FROM recipes WHERE id = $1', [Number(req.params.id)]);

  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Recipe not found.' });
  }
  res.json({ recipe: result.rows[0] });
});

router.post('/', requireRole('admin'), validateRecipe, async (req, res) => {
  const result = await pool.query(
    'INSERT INTO recipes (title, description, category, image_url, cost_per_serving) VALUES ($1, $2, $3, $4, $5) RETURNING *',
    recipeValues(req.body)
  );
  res.status(201).json({ recipe: result.rows[0] });
});

router.put('/:id', requireRole('admin'), checkId, validateRecipe, async (req, res) => {
  const result = await pool.query(
    'UPDATE recipes SET title = $1, description = $2, category = $3, image_url = $4, cost_per_serving = $5 WHERE id = $6 RETURNING *',
    [...recipeValues(req.body), Number(req.params.id)]
  );

  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Recipe not found.' });
  }
  res.json({ recipe: result.rows[0] });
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
