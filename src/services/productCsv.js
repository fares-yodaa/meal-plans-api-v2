const { parse } = require('csv-parse/sync');
const pool = require('../db');
const HttpError = require('../httpError');

const REQUIRED = ['ingredient', 'name', 'pack_label', 'pack_size', 'price', 'stock'];
const HEADER = [...REQUIRED, 'description', 'extra_allergens'];
const MAX_ROWS = 500;

const number = (text) => (text === '' ? NaN : Number(text));

// Reads a CSV file into products. Returns { products, errors }, where each error names the line in the file.
async function readProducts(text, productError) {
  if (typeof text !== 'string' || !text.trim()) {
    throw new HttpError(400, 'Please choose a CSV file with your products.');
  }

  let rows;
  try {
    rows = parse(text, { bom: true, trim: true, skip_empty_lines: true, info: true, columns: (header) => header.map((column) => column.toLowerCase()) });
  } catch (error) {
    throw new HttpError(400, 'This file could not be read as CSV: ' + error.message);
  }
  if (rows.length === 0) {
    throw new HttpError(400, 'This file has no products in it.');
  }
  if (rows.length > MAX_ROWS) {
    throw new HttpError(400, `Import up to ${MAX_ROWS} products at a time.`);
  }
  const missing = REQUIRED.filter((column) => !(column in rows[0].record));
  if (missing.length > 0) {
    throw new HttpError(400, 'These columns are missing: ' + missing.join(', '));
  }

  const ingredients = await pool.query('SELECT id, LOWER(name) AS name FROM ingredients');
  const ids = new Map(ingredients.rows.map((item) => [item.name, item.id]));
  const names = new Set();
  const errors = [];
  const products = rows.map(({ record, info }) => {
    const product = {
      ingredient_id: ids.get(record.ingredient.toLowerCase()),
      name: record.name,
      pack_label: record.pack_label,
      pack_size: number(record.pack_size),
      price: number(record.price),
      stock: number(record.stock),
      description: record.description || null,
      extra_allergens: (record.extra_allergens || '').split(/[;|]/).map((item) => item.trim().toLowerCase()).filter(Boolean)
    };
    const problem = !product.ingredient_id
      ? `There is no ingredient called "${record.ingredient}".`
      : names.has(product.name) ? 'This product name is in the file twice.' : productError(product);
    if (problem) {
      errors.push({ line: info.lines, message: problem });
    }
    names.add(product.name);
    return product;
  });
  return { products, errors };
}

module.exports = { readProducts, HEADER };
