const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { checkIds } = require('../validation');

const router = express.Router();

router.use(requireAuth, requireRole('shopper'));

async function listItems(userId) {
  const result = await pool.query(
    `SELECT k.ingredient_id, k.quantity, i.name, i.category, i.unit
     FROM kitchen_items k
     JOIN ingredients i ON i.id = k.ingredient_id
     WHERE k.user_id = $1
     ORDER BY i.category, i.name`,
    [userId]
  );
  return result.rows;
}

router.get('/', async (req, res) => {
  res.json({ items: await listItems(req.user.id) });
});

router.put('/:ingredientId', checkIds('ingredientId'), async (req, res) => {
  const { quantity } = req.body || {};
  if (typeof quantity !== 'number' || !(quantity >= 0.01 && quantity <= 100000)) {
    return res.status(400).json({ message: 'Amount must be a number above 0.' });
  }

  try {
    await pool.query(
      `INSERT INTO kitchen_items (user_id, ingredient_id, quantity) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, ingredient_id) DO UPDATE SET quantity = $3`,
      [req.user.id, Number(req.params.ingredientId), quantity]
    );
  } catch (error) {
    if (error.code === '23503') {
      return res.status(404).json({ message: 'Ingredient not found.' });
    }
    throw error;
  }
  res.json({ items: await listItems(req.user.id) });
});

router.delete('/:ingredientId', checkIds('ingredientId'), async (req, res) => {
  const result = await pool.query(
    'DELETE FROM kitchen_items WHERE user_id = $1 AND ingredient_id = $2',
    [req.user.id, Number(req.params.ingredientId)]
  );
  if (result.rowCount === 0) {
    return res.status(404).json({ message: 'This ingredient is not in your kitchen.' });
  }
  res.json({ items: await listItems(req.user.id) });
});

module.exports = router;
