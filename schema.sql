CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'shopper' CHECK (role IN ('shopper', 'admin')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE recipes (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  image_url TEXT,
  cost_per_serving NUMERIC(10,2) NOT NULL CHECK (cost_per_serving >= 0),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE meal_plans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL,
  budget NUMERIC(10,2) NOT NULL CHECK (budget > 0),
  people INTEGER NOT NULL CHECK (people > 0),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE plan_meals (
  id SERIAL PRIMARY KEY,
  plan_id INTEGER NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE RESTRICT,
  day_of_week VARCHAR(10) NOT NULL CHECK (day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO recipes (title, description, category, image_url, cost_per_serving) VALUES
('Mansaf', 'Rice and lamb served with jameed sauce and almonds.', 'Main', 'https://upload.wikimedia.org/wikipedia/commons/8/86/Mansaf%2C_the_traditional_dish_of_Jordan.jpg', 4.50),
('Maqluba', 'Layered rice with chicken, fried eggplant and cauliflower.', 'Main', 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2d/Makluba.JPG/960px-Makluba.JPG', 3.20),
('Mujadara', 'Lentils and rice topped with fried onions.', 'Main', 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c9/Mujaddara.jpg/960px-Mujaddara.jpg', 1.80),
('Falafel Plate', 'Crispy chickpea falafel served with pita, pickles and tahini.', 'Main', 'https://www.themealdb.com/images/media/meals/u5e9qq1763795441.jpg', 1.50),
('Hummus and Pita', 'Mashed chickpeas with tahini and olive oil, served with pita.', 'Breakfast', 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bf/Lebanese_style_hummus.jpg/960px-Lebanese_style_hummus.jpg', 1.50),
('Chicken Shawarma Wrap', 'Spiced chicken wrapped in bread with garlic sauce and pickles.', 'Main', 'https://www.themealdb.com/images/media/meals/hcg6l91763596970.jpg', 2.80),
('Lentil Soup', 'A simple soup with red lentils, cumin and lemon.', 'Soup', 'https://upload.wikimedia.org/wikipedia/commons/6/61/EgFoodLentilSoup.jpg', 1.20),
('Fattoush Salad', 'Fresh vegetables and toasted pita with sumac and lemon dressing.', 'Salad', 'https://upload.wikimedia.org/wikipedia/commons/9/93/Fattoush_mixed-salad.jpg', 1.40),
('Shish Tawook', 'Marinated grilled chicken skewers served with rice.', 'Main', 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/40/Tavuk_%C5%9Ei%C5%9F.jpg/960px-Tavuk_%C5%9Ei%C5%9F.jpg', 3.50),
('Kofta Bil Tahini', 'Baked minced beef kofta with potatoes and tahini sauce.', 'Main', 'https://upload.wikimedia.org/wikipedia/commons/7/7e/EgFoodKofta.jpg', 3.80),
('Musakhan', 'Roasted chicken with sumac onions on flatbread.', 'Main', 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Mushakhan_Dish.jpg/960px-Mushakhan_Dish.jpg', 3.60),
('Shakshuka', 'Eggs poached in a tomato and pepper sauce.', 'Breakfast', 'https://www.themealdb.com/images/media/meals/g373701551450225.jpg', 1.30),
('Pasta Marinara', 'Pasta tossed in a tomato, garlic and basil sauce.', 'Main', 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/33/Spaghettata.JPG/960px-Spaghettata.JPG', 1.60),
('Grilled Chicken and Rice', 'Grilled chicken breast served with rice and vegetables.', 'Main', 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/47/Liat_Portal_for_Foodie_Disorder_-_Grilled_chicken_with_rice_and_vegetables.jpg/960px-Liat_Portal_for_Foodie_Disorder_-_Grilled_chicken_with_rice_and_vegetables.jpg', 3.00),
('Vegetable Stir Fry', 'Seasonal vegetables stir-fried with soy sauce and garlic.', 'Main', 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ae/Stir_fried_mixed_vegetables.jpg/960px-Stir_fried_mixed_vegetables.jpg', 1.70);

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
