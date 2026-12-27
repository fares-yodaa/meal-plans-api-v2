INSERT INTO users (name, email, password_hash, role) VALUES
('Admin', 'admin@mealplan.local', '$2b$10$O8IIByFtzEyWpDNB9uvn6eJeweTWFUth3tqdlkjYcVXvL017nQRQe', 'admin'),
('Shopper', 'shopper@mealplan.local', '$2b$10$WdWfpuctrr1Jhhi4BuA3WePOykk0FoqQoDTYAbHnPqxUjj6Y5qnqa', 'shopper')
ON CONFLICT (email) DO NOTHING;

INSERT INTO meal_plans (user_id, name, budget, people)
SELECT u.id, p.name, p.budget, p.people
FROM users u
CROSS JOIN (VALUES
  ('Weekly Family Meals', 40.00, 2),
  ('Weekend Meals', 15.00, 1)
) AS p(name, budget, people)
WHERE u.email = 'shopper@mealplan.local'
  AND NOT EXISTS (
    SELECT 1 FROM meal_plans mp
    WHERE mp.user_id = u.id AND mp.name = p.name
  );

INSERT INTO plan_meals (plan_id, recipe_id, day_of_week)
SELECT mp.id, r.id, m.day_of_week
FROM (VALUES
  ('Weekly Family Meals', 'Mansaf', 'Monday'),
  ('Weekly Family Meals', 'Mujadara', 'Tuesday'),
  ('Weekly Family Meals', 'Fattoush Salad', 'Wednesday'),
  ('Weekly Family Meals', 'Maqluba', 'Thursday'),
  ('Weekend Meals', 'Shakshuka', 'Saturday'),
  ('Weekend Meals', 'Lentil Soup', 'Saturday'),
  ('Weekend Meals', 'Musakhan', 'Sunday')
) AS m(plan_name, recipe_title, day_of_week)
JOIN users u ON u.email = 'shopper@mealplan.local'
JOIN meal_plans mp ON mp.user_id = u.id AND mp.name = m.plan_name
JOIN recipes r ON r.title = m.recipe_title
WHERE NOT EXISTS (
  SELECT 1 FROM plan_meals pm
  WHERE pm.plan_id = mp.id AND pm.recipe_id = r.id AND pm.day_of_week = m.day_of_week
);
