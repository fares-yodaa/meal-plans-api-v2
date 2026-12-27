const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const HttpError = require('../httpError');
const { isId, isWholeNumber, isMoney, isText, checkIds } = require('../validation');

const { isListOf, ALLERGENS } = require('../answers');
const { getSettings } = require('../services/settings');
const { readProducts, HEADER } = require('../services/productCsv');

const router = express.Router();
const MAX_PHOTO = '1mb';
const MAX_CSV = '500kb';
const STORE_COLUMNS = 'id, name, branch, city, status, address, phone, opening_hours, description';

router.use(requireAuth, requireRole('supermarket'));

router.use(async (req, res, next) => {
  const result = await pool.query(`SELECT ${STORE_COLUMNS} FROM supermarkets WHERE owner_id = $1`, [req.user.id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'No supermarket is linked to this account.' });
  }
  req.store = result.rows[0];
  next();
});

// Returns what is wrong with a product, or an empty string. Also used for each row of a CSV file.
function productError({ ingredient_id, name, pack_label, pack_size, price, stock, description, extra_allergens = [] }) {
  if (!isId(ingredient_id)) return 'Please choose an ingredient.';
  if (!isText(name, 2, 120)) return 'Product name must be between 2 and 120 characters.';
  if (!isText(pack_label, 1, 30)) return 'Pack label is required and must be 30 characters or fewer.';
  if (typeof pack_size !== 'number' || !(pack_size >= 0.01 && pack_size <= 100000)) return 'Pack size must be a number above 0.';
  if (!isMoney(price, 0.01, 1000)) return 'Price must be between 0.01 and 1000 JOD with at most two decimal places.';
  if (!isWholeNumber(stock, 0, 100000)) return 'Stock must be a whole number, 0 or more.';
  if (description && !isText(description, 1, 500)) return 'Description must be 500 characters or fewer.';
  if (!isListOf(extra_allergens, ALLERGENS)) return 'Please choose allergens from the list.';
  return '';
}

function validateProduct(req, res, next) {
  const message = productError(req.body || {});
  if (message) {
    return res.status(400).json({ message });
  }
  next();
}

function productValues(body) {
  return [
    body.ingredient_id, body.name.trim(), body.pack_label.trim(), body.pack_size, body.price, body.stock,
    (body.description || '').trim() || null, body.extra_allergens ?? []
  ];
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
    `SELECT p.id, p.ingredient_id, p.name, p.pack_label, p.pack_size, p.price, p.stock, p.description, p.extra_allergens, p.updated_at,
            i.name AS ingredient_name, i.category, i.unit, i.allergens, (EXTRACT(EPOCH FROM ph.updated_at) * 1000)::bigint::text AS photo_version
     FROM products p
     JOIN ingredients i ON i.id = p.ingredient_id
     LEFT JOIN product_photos ph ON ph.product_id = p.id
     WHERE p.supermarket_id = $1
     ORDER BY p.name`,
    [req.store.id]
  );
  const plans = await pool.query(
    'SELECT COUNT(DISTINCT plan_id)::int AS count, COALESCE(SUM(line_cost), 0) AS value FROM shopping_items WHERE supermarket_id = $1',
    [req.store.id]
  );
  const popular = await pool.query(
    `SELECT s.product_name AS name, SUM(s.packs)::int AS packs
     FROM shopping_items s
     WHERE s.supermarket_id = $1
     GROUP BY s.product_name
     ORDER BY packs DESC, name
     LIMIT 5`,
    [req.store.id]
  );
  const { low_stock_level: lowStock } = await getSettings();
  res.json({
    store: req.store,
    low_stock_level: lowStock,
    products: products.rows,
    summary: {
      products: products.rows.length,
      low_stock: products.rows.filter((item) => item.stock > 0 && item.stock <= lowStock).length,
      out_of_stock: products.rows.filter((item) => item.stock === 0).length,
      plans: plans.rows[0].count,
      plan_value: plans.rows[0].value
    },
    popular: popular.rows
  });
});

router.patch('/', async (req, res) => {
  const { name, branch, city, address, phone, opening_hours: hours, description } = req.body || {};
  if (!isText(name, 2, 80) || !isText(branch, 2, 80) || !isText(city, 2, 60)) {
    return res.status(400).json({ message: 'Please enter the supermarket name, branch and city.' });
  }
  const optional = [['Address', address, 200], ['Phone', phone, 30], ['Opening hours', hours, 100], ['Description', description, 500]];
  for (const [label, value, max] of optional) {
    if (value && !isText(value, 1, max)) {
      return res.status(400).json({ message: `${label} must be ${max} characters or fewer.` });
    }
  }

  try {
    const result = await pool.query(
      `UPDATE supermarkets SET name = $1, branch = $2, city = $3, address = $4, phone = $5, opening_hours = $6, description = $7
       WHERE id = $8 RETURNING ${STORE_COLUMNS}`,
      [name.trim(), branch.trim(), city.trim(), ...optional.map(([, value]) => (value || '').trim() || null), req.store.id]
    );
    res.json({ store: result.rows[0] });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'This supermarket branch is already registered.' });
    }
    throw error;
  }
});

router.get('/products/template.csv', (req, res) => {
  res.attachment('eatease-products.csv').type('text/csv').send(HEADER.join(',') + '\n');
});

// Adds the products in a CSV file, and updates the ones with a name the store already has. One bad row stops the whole file.
router.post('/products/import', express.text({ type: 'text/csv', limit: MAX_CSV }), async (req, res) => {
  const { products, errors } = await readProducts(req.body, productError);
  if (errors.length > 0) {
    return res.status(400).json({ message: 'Nothing was imported. Please fix these rows and try again.', errors });
  }
  const added = await pool.transaction(async (client) => {
    let count = 0;
    for (const product of products) {
      const result = await client.query(
        `INSERT INTO products (ingredient_id, name, pack_label, pack_size, price, stock, description, extra_allergens, supermarket_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (supermarket_id, name) DO UPDATE SET ingredient_id = $1, pack_label = $3, pack_size = $4, price = $5, stock = $6,
           description = COALESCE($7, products.description), extra_allergens = $8, updated_at = CURRENT_TIMESTAMP
         RETURNING (xmax = 0) AS is_new`,
        [...productValues(product), req.store.id]
      );
      count += result.rows[0].is_new ? 1 : 0;
    }
    return count;
  });
  res.status(201).json({ added, updated: products.length - added });
});

router.post('/products', validateProduct, async (req, res) => {
  const result = await pool.query(
    `INSERT INTO products (ingredient_id, name, pack_label, pack_size, price, stock, description, extra_allergens, supermarket_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
    [...productValues(req.body), req.store.id]
  ).catch(explain);
  res.status(201).json({ product: result.rows[0] });
});

router.put('/products/:id', checkIds('id'), checkProduct, validateProduct, async (req, res) => {
  const result = await pool.query(
    `UPDATE products SET ingredient_id = $1, name = $2, pack_label = $3, pack_size = $4, price = $5, stock = $6,
            description = $7, extra_allergens = $8, updated_at = CURRENT_TIMESTAMP
     WHERE id = $9 RETURNING *`,
    [...productValues(req.body), Number(req.params.id)]
  ).catch(explain);
  res.json({ product: result.rows[0] });
});

router.delete('/products/:id', checkIds('id'), checkProduct, async (req, res) => {
  await pool.query('DELETE FROM products WHERE id = $1', [Number(req.params.id)]);
  res.json({ deleted: true });
});

// The file must really be a photo, whatever type the browser says it is.
function photoType(data) {
  if (!Buffer.isBuffer(data)) return null;
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'image/png';
  if (data.subarray(0, 4).toString('latin1') === 'RIFF' && data.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

router.put('/products/:id/photo', checkIds('id'), checkProduct, express.raw({ type: 'image/*', limit: MAX_PHOTO }), async (req, res) => {
  const type = photoType(req.body);
  if (!type) {
    return res.status(400).json({ message: 'Please choose a JPG, PNG or WebP photo.' });
  }
  const result = await pool.query(
    `INSERT INTO product_photos (product_id, content_type, data) VALUES ($1, $2, $3)
     ON CONFLICT (product_id) DO UPDATE SET content_type = $2, data = $3, updated_at = CURRENT_TIMESTAMP
     RETURNING (EXTRACT(EPOCH FROM updated_at) * 1000)::bigint::text AS photo_version`,
    [Number(req.params.id), type, req.body]
  );
  res.json(result.rows[0]);
});

router.delete('/products/:id/photo', checkIds('id'), checkProduct, async (req, res) => {
  await pool.query('DELETE FROM product_photos WHERE product_id = $1', [Number(req.params.id)]);
  res.json({ photo_version: null });
});

module.exports = router;
