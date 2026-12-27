const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const HttpError = require('../httpError');
const { isId, isWholeNumber, isMoney, isText, checkIds } = require('../validation');

const router = express.Router();
const LOW_STOCK = 10;

router.use(requireAuth, requireRole('supermarket'));

router.use(async (req, res, next) => {
  const result = await pool.query('SELECT id, name, branch, city, status FROM supermarkets WHERE owner_id = $1', [req.user.id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'No supermarket is linked to this account.' });
  }
  req.store = result.rows[0];
  next();
});

function validateProduct(req, res, next) {
  const { ingredient_id, name, pack_label, pack_size, price, stock } = req.body || {};

  if (!isId(ingredient_id)) {
    return res.status(400).json({ message: 'Please choose an ingredient.' });
  }
  if (!isText(name, 2, 120)) {
    return res.status(400).json({ message: 'Product name must be between 2 and 120 characters.' });
  }
  if (!isText(pack_label, 1, 30)) {
    return res.status(400).json({ message: 'Pack label is required and must be 30 characters or fewer.' });
  }
  if (typeof pack_size !== 'number' || !(pack_size >= 0.01 && pack_size <= 100000)) {
    return res.status(400).json({ message: 'Pack size must be a number above 0.' });
  }
  if (!isMoney(price, 0.01, 1000)) {
    return res.status(400).json({ message: 'Price must be between 0.01 and 1000 JOD with at most two decimal places.' });
  }
  if (!isWholeNumber(stock, 0, 100000)) {
    return res.status(400).json({ message: 'Stock must be a whole number, 0 or more.' });
  }
  next();
}

function productValues(body) {
  return [body.ingredient_id, body.name.trim(), body.pack_label.trim(), body.pack_size, body.price, body.stock];
}

function explain(error) {
  if (error.code === '23505') {
    throw new HttpError(409, 'Your store already has a product with this name.');
  }
  if (error.code === '23503') {
    throw new HttpError(400, 'Please choose an ingredient from the list.');
  }
  throw error;
}

async function checkProduct(req, res, next) {
  const result = await pool.query('SELECT id, supermarket_id FROM products WHERE id = $1', [Number(req.params.id)]);
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Product not found.' });
  }
  if (result.rows[0].supermarket_id !== req.store.id) {
    return res.status(403).json({ message: 'This product belongs to another supermarket.' });
  }
  next();
}

router.get('/', async (req, res) => {
  const products = await pool.query(
    `SELECT p.id, p.ingredient_id, p.name, p.pack_label, p.pack_size, p.price, p.stock, p.updated_at,
            i.name AS ingredient_name, i.category, i.unit
     FROM products p
     JOIN ingredients i ON i.id = p.ingredient_id
     WHERE p.supermarket_id = $1
     ORDER BY p.name`,
    [req.store.id]
  );
  const plans = await pool.query(
    'SELECT COUNT(*)::int AS count, COALESCE(SUM(shopping_total), 0) AS value FROM meal_plans WHERE supermarket_id = $1',
    [req.store.id]
  );
  const popular = await pool.query(
    `SELECT s.product_name AS name, SUM(s.packs)::int AS packs
     FROM shopping_items s
     JOIN meal_plans mp ON mp.id = s.plan_id
     WHERE mp.supermarket_id = $1
     GROUP BY s.product_name
     ORDER BY packs DESC, name
     LIMIT 5`,
    [req.store.id]
  );
  res.json({
    store: req.store,
    products: products.rows,
    summary: {
      products: products.rows.length,
      low_stock: products.rows.filter((item) => item.stock > 0 && item.stock <= LOW_STOCK).length,
      out_of_stock: products.rows.filter((item) => item.stock === 0).length,
      plans: plans.rows[0].count,
      plan_value: plans.rows[0].value
    },
    popular: popular.rows
  });
});

router.post('/products', validateProduct, async (req, res) => {
  const result = await pool.query(
    `INSERT INTO products (ingredient_id, name, pack_label, pack_size, price, stock, supermarket_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [...productValues(req.body), req.store.id]
  ).catch(explain);
  res.status(201).json({ product: result.rows[0] });
});

router.put('/products/:id', checkIds('id'), checkProduct, validateProduct, async (req, res) => {
  const result = await pool.query(
    `UPDATE products SET ingredient_id = $1, name = $2, pack_label = $3, pack_size = $4, price = $5, stock = $6, updated_at = CURRENT_TIMESTAMP
     WHERE id = $7 RETURNING *`,
    [...productValues(req.body), Number(req.params.id)]
  ).catch(explain);
  res.json({ product: result.rows[0] });
});

router.delete('/products/:id', checkIds('id'), checkProduct, async (req, res) => {
  await pool.query('DELETE FROM products WHERE id = $1', [Number(req.params.id)]);
  res.json({ deleted: true });
});

module.exports = router;
