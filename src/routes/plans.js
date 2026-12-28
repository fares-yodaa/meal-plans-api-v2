const crypto = require('crypto');
const express = require('express');
const pool = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { checkIds, isText } = require('../validation');
const { readAnswers } = require('../answers');
const planService = require('../services/planService');
const { savePreferences } = require('../services/preferences');
const { streamPlanPdf } = require('../services/pdf');

const router = express.Router();
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

router.use(requireAuth, requireRole('shopper'));

function validId(value) {
  return Number.isInteger(value) && value >= 1 && value <= 2147483647;
}

function validatePlan({ name, budget, people }) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 200) {
    return 'Plan name is required and must be 200 characters or fewer.';
  }
  if (typeof budget !== 'number' || !Number.isFinite(budget) || budget <= 0 || budget > 99999999.99) {
    return 'Budget must be a number greater than 0 and no more than 99999999.99.';
  }
  if (Number(budget.toFixed(2)) !== budget) {
    return 'Budget can have at most two decimal places.';
  }
  if (!validId(people)) {
    return 'Number of people must be a positive whole number.';
  }
  return '';
}

function cents(value) {
  return Math.round(Number(value) * 100);
}

async function getTotal(db, planId) {
  const result = await db.query(
    `SELECT COALESCE(SUM(r.cost_per_serving * mp.people), 0) AS total_cost
     FROM meal_plans mp
     LEFT JOIN plan_meals pm ON pm.plan_id = mp.id
     LEFT JOIN recipes r ON r.id = pm.recipe_id
     WHERE mp.id = $1`,
    [planId]
  );
  return Number(result.rows[0].total_cost);
}

function summary(plan, total) {
  return {
    total_cost: total,
    remaining_budget: (cents(plan.budget) - cents(total)) / 100
  };
}

async function checkPlan(req, res, next) {
  const id = Number(req.params.id);
  if (!/^[0-9]+$/.test(req.params.id) || !validId(id)) {
    return res.status(400).json({ message: 'Invalid plan ID.' });
  }

  const result = await pool.query('SELECT * FROM meal_plans WHERE id = $1', [id]);
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Plan not found.' });
  }
  if (result.rows[0].user_id !== req.user.id) {
    return res.status(403).json({ message: 'You do not have permission to access this plan.' });
  }

  req.plan = result.rows[0];
  next();
}

function onlyGenerated(req, res, next) {
  if (req.plan.source === 'manual') {
    return res.status(400).json({ message: 'This is only available for generated plans.' });
  }
  next();
}

function onlyManual(req, res, next) {
  if (req.plan.source !== 'manual') {
    return res.status(400).json({ message: 'Meals in a generated plan can be swapped, but not added or removed.' });
  }
  next();
}

async function changePlan(req, res, action) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query('SELECT * FROM meal_plans WHERE id = $1 FOR UPDATE', [req.plan.id]);
    let response;

    if (result.rows.length === 0) {
      response = { status: 404, body: { message: 'Plan not found.' } };
    } else {
      response = await action(client, result.rows[0]);
    }

    await client.query(response.status >= 400 ? 'ROLLBACK' : 'COMMIT');
    res.status(response.status).json(response.body);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

router.get('/', async (req, res) => {
  const result = await pool.query(
    `SELECT mp.id, mp.user_id, mp.name, mp.budget, mp.people, mp.source, mp.created_at, mp.several_supermarkets,
            (mp.answers->>'days')::int AS days, s.name AS supermarket_name,
            COALESCE(mp.shopping_total, SUM(r.cost_per_serving * mp.people), 0) AS total_cost
     FROM meal_plans mp
     LEFT JOIN supermarkets s ON s.id = mp.supermarket_id
     LEFT JOIN plan_meals pm ON pm.plan_id = mp.id
     LEFT JOIN recipes r ON r.id = pm.recipe_id
     WHERE mp.user_id = $1
     GROUP BY mp.id, s.name
     ORDER BY mp.id DESC`,
    [req.user.id]
  );
  res.json({ plans: result.rows });
});

router.post('/', async (req, res) => {
  const { name, budget, people } = req.body || {};
  const error = validatePlan({ name, budget, people });
  if (error) {
    return res.status(400).json({ message: error });
  }

  const result = await pool.query(
    'INSERT INTO meal_plans (user_id, name, budget, people) VALUES ($1, $2, $3, $4) RETURNING *',
    [req.user.id, name.trim(), budget, people]
  );
  res.status(201).json({ plan: result.rows[0] });
});

router.post('/generate', async (req, res) => {
  const body = req.body || {};
  const { error, answers } = readAnswers(body);
  if (error) {
    return res.status(400).json({ message: error });
  }
  if (body.name !== undefined && !isText(body.name, 1, 200)) {
    return res.status(400).json({ message: 'Plan name must be between 1 and 200 characters.' });
  }

  const plan = await planService.createPlan(req.user.id, answers, { name: body.name?.trim() });
  await savePreferences(req.user.id, answers);
  res.status(201).json(await planService.planDetails(plan));
});

router.get('/:id', checkPlan, async (req, res) => {
  const plan = req.plan;
  if (plan.source !== 'manual') {
    return res.json(await planService.planDetails(plan));
  }
  const result = await pool.query(
    `SELECT pm.id, pm.plan_id, pm.recipe_id, pm.day_of_week,
            r.title, r.category, r.image_url, r.cost_per_serving
     FROM plan_meals pm
     JOIN recipes r ON r.id = pm.recipe_id
     WHERE pm.plan_id = $1
     ORDER BY array_position($2::varchar[], pm.day_of_week), pm.id`,
    [plan.id, days]
  );
  const total = await getTotal(pool, plan.id);
  res.json({ plan, meals: result.rows, ...summary(plan, total) });
});

router.put('/:id', checkPlan, async (req, res) => {
  await changePlan(req, res, async (client, plan) => {
    const body = req.body || {};
    const name = body.name !== undefined ? body.name : plan.name;
    const budget = body.budget !== undefined ? body.budget : Number(plan.budget);
    const people = body.people !== undefined ? body.people : plan.people;
    const error = validatePlan({ name, budget, people });

    if (error) {
      return { status: 400, body: { message: error } };
    }

    if (plan.source !== 'manual' && people !== plan.people) {
      return { status: 400, body: { message: 'Make a new plan to change the number of people.' } };
    }

    const totalResult = await client.query(
      `SELECT COALESCE(SUM(r.cost_per_serving * $2), 0) AS total_cost
       FROM plan_meals pm
       JOIN recipes r ON r.id = pm.recipe_id
       WHERE pm.plan_id = $1`,
      [plan.id, people]
    );
    const total = plan.shopping_total ?? Number(totalResult.rows[0].total_cost);

    if (cents(total) > cents(budget)) {
      return {
        status: 400,
        body: { error: `The plan total of ${total.toFixed(2)} JOD exceeds your budget of ${budget.toFixed(2)} JOD` }
      };
    }

    const result = await client.query(
      'UPDATE meal_plans SET name = $1, budget = $2, people = $3 WHERE id = $4 RETURNING *',
      [name.trim(), budget, people, plan.id]
    );
    return { status: 200, body: { plan: result.rows[0] } };
  });
});

router.delete('/:id', checkPlan, async (req, res) => {
  const result = await pool.query(
    'DELETE FROM meal_plans WHERE id = $1 AND user_id = $2 RETURNING id',
    [req.plan.id, req.user.id]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Plan not found.' });
  }
  res.json({ deleted: true });
});

router.post('/:id/meals', checkPlan, onlyManual, async (req, res) => {
  const { recipe_id, day_of_week } = req.body || {};

  if (!validId(recipe_id)) {
    return res.status(400).json({ message: 'Please choose a valid recipe.' });
  }
  if (!days.includes(day_of_week)) {
    return res.status(400).json({ message: 'Day must be Monday, Tuesday, Wednesday, Thursday, Friday, Saturday or Sunday.' });
  }

  await changePlan(req, res, async (client, plan) => {
    const recipeResult = await client.query("SELECT * FROM recipes WHERE id = $1 AND status = 'approved'", [recipe_id]);
    if (recipeResult.rows.length === 0) {
      return { status: 404, body: { message: 'Recipe not found.' } };
    }

    const recipe = recipeResult.rows[0];
    const currentTotal = await getTotal(client, plan.id);
    const newTotal = (cents(currentTotal) + cents(recipe.cost_per_serving) * plan.people) / 100;

    if (cents(newTotal) > cents(plan.budget)) {
      return {
        status: 400,
        body: { error: `Adding this recipe would bring the plan total to ${newTotal.toFixed(2)} JOD, which exceeds your budget of ${Number(plan.budget).toFixed(2)} JOD` }
      };
    }

    const result = await client.query(
      'INSERT INTO plan_meals (plan_id, recipe_id, day_of_week) VALUES ($1, $2, $3) RETURNING *',
      [plan.id, recipe_id, day_of_week]
    );
    return { status: 201, body: { meal: result.rows[0], ...summary(plan, newTotal) } };
  });
});

router.delete('/:id/meals/:mealId', checkPlan, onlyManual, async (req, res) => {
  const mealId = Number(req.params.mealId);
  if (!/^[0-9]+$/.test(req.params.mealId) || !validId(mealId)) {
    return res.status(400).json({ message: 'Invalid meal ID.' });
  }

  await changePlan(req, res, async (client, plan) => {
    const result = await client.query(
      'DELETE FROM plan_meals WHERE id = $1 AND plan_id = $2 RETURNING id',
      [mealId, plan.id]
    );
    if (result.rows.length === 0) {
      return { status: 404, body: { message: 'Meal not found.' } };
    }

    const total = await getTotal(client, plan.id);
    return { status: 200, body: { deleted: true, ...summary(plan, total) } };
  });
});

router.get('/:id/meals/:mealId/options', checkPlan, onlyGenerated, checkIds('mealId'), async (req, res) => {
  res.json({ options: await planService.getSwapOptions(req.plan, Number(req.params.mealId)) });
});

router.put('/:id/meals/:mealId', checkPlan, onlyGenerated, checkIds('mealId'), async (req, res) => {
  const { recipe_id } = req.body || {};
  if (!validId(recipe_id)) {
    return res.status(400).json({ message: 'Please choose a valid recipe.' });
  }
  const plan = await planService.swapMeal(req.plan, Number(req.params.mealId), recipe_id);
  res.json(await planService.planDetails(plan));
});

router.patch('/:id/items/:itemId', checkPlan, onlyGenerated, checkIds('itemId'), async (req, res) => {
  const { checked } = req.body || {};
  if (typeof checked !== 'boolean') {
    return res.status(400).json({ message: 'Checked must be true or false.' });
  }
  const result = await pool.query(
    'UPDATE shopping_items SET checked = $1 WHERE id = $2 AND plan_id = $3 RETURNING id, checked',
    [checked, Number(req.params.itemId), req.plan.id]
  );
  if (result.rows.length === 0) {
    return res.status(404).json({ message: 'Shopping item not found.' });
  }
  res.json({ item: result.rows[0] });
});

router.get('/:id/compare', checkPlan, onlyGenerated, async (req, res) => {
  res.json({ supermarkets: await planService.compareStores(req.plan) });
});

router.put('/:id/supermarket', checkPlan, onlyGenerated, async (req, res) => {
  const { supermarket_id } = req.body || {};
  if (supermarket_id !== null && !validId(supermarket_id)) {
    return res.status(400).json({ message: 'Please choose a supermarket.' });
  }
  const plan = await planService.moveToStore(req.plan, supermarket_id);
  res.json(await planService.planDetails(plan));
});

router.post('/:id/regenerate', checkPlan, onlyGenerated, async (req, res) => {
  const plan = await planService.regeneratePlan(req.plan);
  res.status(201).json(await planService.planDetails(plan));
});

router.post('/:id/use-kitchen', checkPlan, onlyGenerated, async (req, res) => {
  const plan = await planService.takeKitchenFood(req.plan);
  res.json(await planService.planDetails(plan));
});

// Makes a secret link to the shopping list. Asking again gives the same link.
router.post('/:id/share', checkPlan, onlyGenerated, async (req, res) => {
  const result = await pool.query(
    'UPDATE meal_plans SET share_token = COALESCE(share_token, $1) WHERE id = $2 RETURNING share_token',
    [crypto.randomBytes(24).toString('base64url'), req.plan.id]
  );
  res.json(result.rows[0]);
});

router.delete('/:id/share', checkPlan, async (req, res) => {
  await pool.query('UPDATE meal_plans SET share_token = NULL WHERE id = $1', [req.plan.id]);
  res.json({ share_token: null });
});

router.get('/:id/pdf', checkPlan, onlyGenerated, async (req, res) => {
  streamPlanPdf(await planService.planDetails(req.plan), days, res);
});

module.exports = router;
