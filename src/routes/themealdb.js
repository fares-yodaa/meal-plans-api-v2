const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/search', async (req, res) => {
  const q = req.query.q;
  if (typeof q !== 'string' || !q.trim()) {
    return res.status(400).json({ message: 'Please enter a recipe name to search.' });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const response = await fetch(
      `https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(q.trim())}`,
      { signal: controller.signal }
    );
    if (!response.ok) {
      throw new Error('TheMealDB request failed');
    }

    const data = await response.json();
    const meals = (data.meals || []).map((m) => ({
      id: m.idMeal,
      title: m.strMeal,
      category: m.strCategory || '',
      description: (m.strInstructions || '').slice(0, 300),
      instructions: (m.strInstructions || '').slice(0, 5000),
      cuisine: m.strArea || '',
      image_url: m.strMealThumb || ''
    }));
    res.json({ meals });
  } catch {
    res.status(502).json({ error: 'Could not reach TheMealDB right now. Please try again later.' });
  } finally {
    clearTimeout(timer);
  }
});

module.exports = router;
