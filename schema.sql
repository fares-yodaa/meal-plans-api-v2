CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'shopper' CHECK (role IN ('shopper', 'supermarket', 'admin')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE supermarkets (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  name VARCHAR(80) NOT NULL,
  branch VARCHAR(80) NOT NULL,
  city VARCHAR(60) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (name, branch)
);

CREATE TABLE ingredients (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) UNIQUE NOT NULL,
  category VARCHAR(40) NOT NULL,
  unit VARCHAR(3) NOT NULL CHECK (unit IN ('g', 'ml', 'pc')),
  allergens TEXT[] NOT NULL DEFAULT '{}',
  animal VARCHAR(10) NOT NULL DEFAULT 'none' CHECK (animal IN ('none', 'dairy', 'egg', 'meat', 'fish')),
  substitute_id INTEGER REFERENCES ingredients(id) ON DELETE SET NULL
);

CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  supermarket_id INTEGER NOT NULL REFERENCES supermarkets(id) ON DELETE CASCADE,
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  name VARCHAR(120) NOT NULL,
  pack_label VARCHAR(30) NOT NULL,
  pack_size NUMERIC(10,2) NOT NULL CHECK (pack_size > 0),
  price NUMERIC(10,2) NOT NULL CHECK (price > 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (supermarket_id, name)
);

CREATE TABLE recipes (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  image_url TEXT,
  cost_per_serving NUMERIC(10,2) NOT NULL CHECK (cost_per_serving >= 0),
  meal_type VARCHAR(10) NOT NULL DEFAULT 'main' CHECK (meal_type IN ('breakfast', 'main')),
  cuisine VARCHAR(40),
  prep_minutes INTEGER NOT NULL DEFAULT 30 CHECK (prep_minutes BETWEEN 1 AND 600),
  servings INTEGER NOT NULL DEFAULT 4 CHECK (servings BETWEEN 1 AND 20),
  instructions TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE recipe_ingredients (
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  quantity NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (recipe_id, ingredient_id)
);

CREATE TABLE shopper_preferences (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  answers JSONB NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE kitchen_items (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  quantity NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (user_id, ingredient_id)
);

CREATE TABLE meal_plans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(200) NOT NULL,
  budget NUMERIC(10,2) NOT NULL CHECK (budget > 0),
  people INTEGER NOT NULL CHECK (people > 0),
  source VARCHAR(10) NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'planner', 'ai')),
  source_note TEXT,
  supermarket_id INTEGER REFERENCES supermarkets(id) ON DELETE SET NULL,
  answers JSONB,
  substitutions JSONB NOT NULL DEFAULT '[]',
  kitchen JSONB NOT NULL DEFAULT '[]',
  kitchen_used JSONB NOT NULL DEFAULT '[]',
  kitchen_saving NUMERIC(10,2) NOT NULL DEFAULT 0,
  kitchen_taken_at TIMESTAMP,
  shopping_total NUMERIC(10,2),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE plan_meals (
  id SERIAL PRIMARY KEY,
  plan_id INTEGER NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE RESTRICT,
  day_of_week VARCHAR(10) NOT NULL CHECK (day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
  slot VARCHAR(10) CHECK (slot IN ('breakfast', 'lunch', 'dinner')),
  servings INTEGER,
  cost NUMERIC(10,2),
  is_leftover BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (plan_id, day_of_week, slot)
);

CREATE TABLE shopping_items (
  id SERIAL PRIMARY KEY,
  plan_id INTEGER NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
  ingredient_id INTEGER REFERENCES ingredients(id) ON DELETE SET NULL,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(120) NOT NULL,
  category VARCHAR(40) NOT NULL,
  pack_label VARCHAR(30) NOT NULL,
  packs INTEGER NOT NULL CHECK (packs > 0),
  unit_price NUMERIC(10,2) NOT NULL,
  line_cost NUMERIC(10,2) NOT NULL,
  checked BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE ai_requests (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  outcome VARCHAR(20) NOT NULL DEFAULT 'started' CHECK (outcome IN ('started', 'accepted', 'rejected', 'failed')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_products_ingredient ON products (ingredient_id);
CREATE INDEX idx_meal_plans_user ON meal_plans (user_id, created_at);
CREATE INDEX idx_shopping_items_plan ON shopping_items (plan_id);
CREATE INDEX idx_ai_requests_user ON ai_requests (user_id, created_at);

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

UPDATE recipes SET meal_type = 'main', cuisine = 'Jordanian', prep_minutes = 120, instructions = 'Soak and blend the jameed.
Boil the lamb, then simmer it in the jameed sauce.
Cook the rice with butter.
Layer shrak, rice and lamb; garnish with almonds.' WHERE title = 'Mansaf';

UPDATE recipes SET meal_type = 'main', cuisine = 'Jordanian', prep_minutes = 75, instructions = 'Season the chicken and brown it in a deep pot.
Fry the eggplant and cauliflower until golden.
Rinse the rice and soak it for 15 minutes.
Layer tomatoes, chicken, vegetables and rice in the pot.
Add hot stock, cover and cook on low heat for 30 minutes.
Rest 10 minutes, flip onto a tray and serve with yogurt.' WHERE title = 'Maqluba';

UPDATE recipes SET meal_type = 'main', cuisine = 'Levantine', prep_minutes = 45, instructions = 'Boil the lentils until half cooked.
Add rice and cook together.
Fry sliced onions until crisp.
Serve topped with onions, with salad and yogurt.' WHERE title = 'Mujadara';

UPDATE recipes SET meal_type = 'main', cuisine = 'Levantine', prep_minutes = 30, instructions = 'Mix the falafel powder with water and rest it for 15 minutes.
Shape and fry until golden.
Thin the tahini with lemon juice and water.
Serve with pita, vegetables and sauce.' WHERE title = 'Falafel Plate';

UPDATE recipes SET meal_type = 'breakfast', cuisine = 'Levantine', prep_minutes = 15, instructions = 'Blend chickpeas with tahini, lemon and garlic.
Loosen with a little cold water.
Finish with olive oil and parsley.
Serve with bread.' WHERE title = 'Hummus and Pita';

UPDATE recipes SET meal_type = 'main', cuisine = 'Levantine', prep_minutes = 30, instructions = 'Marinate sliced chicken with spices and lemon.
Sear the chicken until charred.
Mix the yogurt with garlic.
Wrap the chicken in bread with sauce and cucumber.' WHERE title = 'Chicken Shawarma Wrap';

UPDATE recipes SET meal_type = 'main', cuisine = 'Jordanian', prep_minutes = 35, instructions = 'Soften onion and carrot in oil.
Add lentils, potato and water; simmer 25 minutes.
Blend smooth and season.
Serve with lemon and toasted bread.' WHERE title = 'Lentil Soup';

UPDATE recipes SET meal_type = 'main', cuisine = 'Levantine', prep_minutes = 20, instructions = 'Toast bread pieces until crisp.
Chop the vegetables and herbs.
Dress with lemon, oil and sumac.
Add the bread just before serving.' WHERE title = 'Fattoush Salad';

UPDATE recipes SET meal_type = 'main', cuisine = 'Levantine', prep_minutes = 45, instructions = 'Marinate the chicken in yogurt, garlic, lemon and tomato paste.
Thread it onto skewers and grill for 12 minutes.
Cook the rice.
Serve the skewers over rice.' WHERE title = 'Shish Tawook';

UPDATE recipes SET meal_type = 'main', cuisine = 'Jordanian', prep_minutes = 60, instructions = 'Mix the mince with onion, parsley and spices.
Press into a tray and top with sliced potato.
Bake for 25 minutes.
Pour over tahini mixed with lemon and water, then bake for 15 minutes.' WHERE title = 'Kofta Bil Tahini';

UPDATE recipes SET meal_type = 'main', cuisine = 'Palestinian', prep_minutes = 70, instructions = 'Roast the seasoned chicken.
Cook onions slowly in olive oil with sumac.
Spread onions on bread and top with chicken.
Bake 10 minutes and garnish with almonds.' WHERE title = 'Musakhan';

UPDATE recipes SET meal_type = 'breakfast', cuisine = 'Levantine', prep_minutes = 25, instructions = 'Soften onion, pepper and garlic in oil.
Add chopped tomatoes and simmer 10 minutes.
Crack in the eggs, cover and cook until set.
Serve with bread.' WHERE title = 'Shakshuka';

UPDATE recipes SET meal_type = 'main', cuisine = 'Italian', prep_minutes = 25, instructions = 'Cook the pasta.
Soften onion and garlic in olive oil.
Add the tomatoes and paste, then simmer for 15 minutes.
Stir in the basil and toss with the pasta.' WHERE title = 'Pasta Marinara';

UPDATE recipes SET meal_type = 'main', cuisine = 'International', prep_minutes = 40, instructions = 'Season the chicken with lemon and oil.
Grill it for 6 minutes on each side.
Cook the rice.
Steam the vegetables and serve together.' WHERE title = 'Grilled Chicken and Rice';

UPDATE recipes SET meal_type = 'main', cuisine = 'International', prep_minutes = 20, instructions = 'Slice all the vegetables thinly.
Heat the oil and fry the garlic.
Add the vegetables and stir over high heat for 6 minutes.
Finish with soy sauce.' WHERE title = 'Vegetable Stir Fry';

INSERT INTO recipes (title, description, category, cost_per_serving, meal_type, cuisine, prep_minutes, instructions) VALUES
('Foul medames', 'Warm fava beans with lemon, garlic and olive oil.', 'Breakfast', 0.35, 'breakfast', 'Jordanian', 15, 'Warm the beans with a splash of water.
Mash lightly with garlic and lemon juice.
Top with olive oil and chopped tomato.
Serve with warm bread.'),
('Labneh & za''atar plate', 'Labneh with za''atar, olive oil and fresh vegetables.', 'Breakfast', 0.5, 'breakfast', 'Jordanian', 10, 'Spread labneh on a plate.
Sprinkle za''atar and drizzle oil.
Slice the vegetables.
Serve with bread.'),
('Oats with banana & honey', 'Warm oats cooked in milk with banana.', 'Breakfast', 0.6, 'breakfast', 'International', 10, 'Simmer oats in milk for 5 minutes.
Slice the bananas.
Top with banana and honey.'),
('Cheese & vegetable omelette', 'Fluffy omelette with Akkawi cheese and peppers.', 'Breakfast', 0.55, 'breakfast', 'International', 15, 'Beat the eggs.
Cook peppers in butter, add eggs and cheese.
Fold and serve with tomato and bread.'),
('Manakish za''atar', 'Home-made flatbreads topped with za''atar and olive oil.', 'Breakfast', 0.4, 'breakfast', 'Levantine', 40, 'Make a soft dough and rest 20 minutes.
Roll into rounds.
Spread za''atar mixed with oil.
Bake in a hot oven 8 minutes.'),
('Grilled halloumi plate', 'Pan-grilled halloumi with fresh vegetables.', 'Breakfast', 0.65, 'breakfast', 'Levantine', 15, 'Slice and pan-grill the halloumi.
Cut the vegetables.
Serve warm with bread.'),
('Chicken shawarma bowls', 'Spiced chicken over rice with garlic yogurt.', 'Main', 1.3, 'main', 'Levantine', 30, 'Marinate sliced chicken with spices and lemon.
Cook the rice.
Sear the chicken until charred.
Serve over rice with garlic yogurt and salad.'),
('Kofta bil saniyeh', 'Baked kofta with potatoes in tomato sauce.', 'Main', 2, 'main', 'Jordanian', 60, 'Mix mince with onion, parsley and spices.
Press into a tray and top with sliced potato and tomato.
Pour over diluted tomato paste.
Bake 40 minutes.'),
('Kousa mahshi', 'Zucchini stuffed with rice and minced meat.', 'Main', 1.4, 'main', 'Levantine', 90, 'Core the zucchini.
Mix rice, mince and spices and stuff loosely.
Simmer in tomato sauce with garlic and mint for 50 minutes.'),
('Freekeh soup with chicken', 'Smoky green wheat soup with shredded chicken.', 'Soup', 0.85, 'main', 'Jordanian', 50, 'Boil the chicken with stock cubes.
Toast freekeh in butter with onion.
Add broth and simmer 30 minutes.
Add shredded chicken.'),
('Chicken kabsa', 'Spiced rice with chicken, tomato and carrots.', 'Main', 1.3, 'main', 'Gulf', 70, 'Brown the chicken with onion and spices.
Add tomato, paste and water; simmer.
Add rice and carrots and cook covered.
Garnish with almonds.'),
('Tuna tomato pasta', 'Quick spaghetti with tuna and tomato sauce.', 'Main', 1, 'main', 'Italian', 25, 'Cook the spaghetti.
Make a quick tomato and garlic sauce.
Stir in the tuna.
Toss with pasta.'),
('Fasolia with rice', 'Green bean and tomato stew with vermicelli rice.', 'Main', 1.1, 'main', 'Levantine', 60, 'Brown mince with onion and garlic.
Add beans, tomato and paste; simmer 35 minutes.
Toast vermicelli in oil, add rice and water.
Serve stew over rice.'),
('Bamia with rice', 'Okra and lamb in garlicky tomato sauce.', 'Main', 1.75, 'main', 'Levantine', 70, 'Brown the lamb pieces.
Add okra, tomato, paste and garlic.
Simmer 40 minutes.
Serve with vermicelli rice.'),
('Molokhia with chicken', 'Molokhia stew with chicken, garlic and lemon.', 'Main', 1.35, 'main', 'Levantine', 60, 'Boil chicken with stock cubes.
Add molokhia to the broth and simmer.
Fry garlic and stir it in.
Serve with rice and lemon.'),
('Fattoush with grilled chicken', 'Crunchy bread salad with sumac and grilled chicken.', 'Main', 1.15, 'main', 'Levantine', 30, 'Grill the seasoned chicken.
Toast bread pieces until crisp.
Chop the vegetables and herbs.
Dress with lemon, oil and sumac.'),
('Tabbouleh & falafel plate', 'Parsley tabbouleh with falafel and tahini.', 'Main', 0.85, 'main', 'Levantine', 40, 'Soak the bulgur.
Chop parsley, mint and tomato finely.
Dress with lemon and oil.
Fry falafel and serve with tahini.'),
('Mnazaleh with rice', 'Eggplant and chickpea stew.', 'Main', 0.55, 'main', 'Levantine', 50, 'Roast cubed eggplant.
Cook onion and garlic, add tomato and chickpeas.
Add eggplant and simmer 20 minutes.
Serve with rice.'),
('Spinach fatayer', 'Baked triangles filled with lemony spinach.', 'Main', 0.6, 'main', 'Levantine', 60, 'Make dough and rest.
Mix spinach, onion, sumac and lemon.
Fill and fold into triangles.
Bake 20 minutes and serve with yogurt.'),
('Batata w bayd', 'Potatoes and eggs pan-fried with onion.', 'Main', 0.45, 'main', 'Jordanian', 25, 'Fry diced potato and onion.
Pour in beaten eggs and stir until set.
Serve with salad and bread.'),
('Chickpea & potato stew', 'Hearty vegan stew over rice.', 'Main', 0.6, 'main', 'Levantine', 45, 'Soften onion and garlic.
Add potato, tomato and chickpeas.
Simmer 25 minutes.
Serve with rice.'),
('Chicken & mushroom pasta', 'Creamy spaghetti with chicken and mushrooms.', 'Main', 1.4, 'main', 'Italian', 30, 'Cook the pasta.
Sear chicken, then mushrooms and garlic in butter.
Add milk and reduce to a sauce.
Toss with pasta.'),
('Malfouf (cabbage rolls)', 'Cabbage leaves rolled with rice and meat, cooked with garlic and lemon.', 'Main', 1.2, 'main', 'Levantine', 90, 'Blanch the cabbage leaves.
Mix rice, mince and spices.
Roll and pack in a pot with tomato.
Simmer with garlic and lemon 45 minutes.'),
('Sheikh al-mahshi', 'Fried eggplant stuffed with mince and pine nuts.', 'Main', 1.8, 'main', 'Levantine', 75, 'Fry whole eggplants until soft.
Cook mince with onion and pine nuts.
Stuff the eggplants and bake in tomato sauce.
Serve with rice.'),
('Vegetable rice with laban', 'Buttery rice with vegetables, served with yogurt.', 'Main', 0.6, 'main', 'Jordanian', 40, 'Soften vegetables in butter.
Add rice, spices and water.
Cook covered 20 minutes.
Serve with yogurt.');

INSERT INTO ingredients (name, category, unit, allergens, animal) VALUES
('Chicken breast', 'Meat & poultry', 'g', '{}', 'meat'),
('Chicken thighs', 'Meat & poultry', 'g', '{}', 'meat'),
('Minced beef', 'Meat & poultry', 'g', '{}', 'meat'),
('Minced chicken', 'Meat & poultry', 'g', '{}', 'meat'),
('Lamb shoulder', 'Meat & poultry', 'g', '{}', 'meat'),
('Canned tuna', 'Pantry', 'g', '{fish}', 'fish'),
('Eggs', 'Dairy & eggs', 'pc', '{egg}', 'egg'),
('Fresh milk', 'Dairy & eggs', 'ml', '{dairy}', 'dairy'),
('Yogurt (laban)', 'Dairy & eggs', 'g', '{dairy}', 'dairy'),
('Labneh', 'Dairy & eggs', 'g', '{dairy}', 'dairy'),
('Akkawi cheese', 'Dairy & eggs', 'g', '{dairy}', 'dairy'),
('Halloumi cheese', 'Dairy & eggs', 'g', '{dairy}', 'dairy'),
('Butter', 'Dairy & eggs', 'g', '{dairy}', 'dairy'),
('Jameed', 'Dairy & eggs', 'g', '{dairy}', 'dairy'),
('Basmati rice', 'Grains & bread', 'g', '{}', 'none'),
('Egyptian rice', 'Grains & bread', 'g', '{}', 'none'),
('Bulgur', 'Grains & bread', 'g', '{gluten}', 'none'),
('Freekeh', 'Grains & bread', 'g', '{gluten}', 'none'),
('Red lentils', 'Pantry', 'g', '{}', 'none'),
('Brown lentils', 'Pantry', 'g', '{}', 'none'),
('Canned chickpeas', 'Pantry', 'g', '{}', 'none'),
('Canned fava beans', 'Pantry', 'g', '{}', 'none'),
('Spaghetti', 'Grains & bread', 'g', '{gluten}', 'none'),
('Vermicelli', 'Grains & bread', 'g', '{gluten}', 'none'),
('Flour', 'Grains & bread', 'g', '{gluten}', 'none'),
('Rolled oats', 'Grains & bread', 'g', '{gluten}', 'none'),
('Arabic bread', 'Grains & bread', 'g', '{gluten}', 'none'),
('Taboon bread', 'Grains & bread', 'g', '{gluten}', 'none'),
('Shrak bread', 'Grains & bread', 'g', '{gluten}', 'none'),
('Falafel mix', 'Pantry', 'g', '{}', 'none'),
('Tahini', 'Pantry', 'g', '{sesame}', 'none'),
('Olive oil', 'Pantry', 'ml', '{}', 'none'),
('Sunflower oil', 'Pantry', 'ml', '{}', 'none'),
('Tomatoes', 'Vegetables & fruit', 'g', '{}', 'none'),
('Cucumbers', 'Vegetables & fruit', 'g', '{}', 'none'),
('Onions', 'Vegetables & fruit', 'g', '{}', 'none'),
('Potatoes', 'Vegetables & fruit', 'g', '{}', 'none'),
('Garlic', 'Vegetables & fruit', 'g', '{}', 'none'),
('Eggplant', 'Vegetables & fruit', 'g', '{}', 'none'),
('Cauliflower', 'Vegetables & fruit', 'g', '{}', 'none'),
('Zucchini', 'Vegetables & fruit', 'g', '{}', 'none'),
('Bell peppers', 'Vegetables & fruit', 'g', '{}', 'none'),
('Carrots', 'Vegetables & fruit', 'g', '{}', 'none'),
('Green beans', 'Vegetables & fruit', 'g', '{}', 'none'),
('Frozen okra', 'Frozen', 'g', '{}', 'none'),
('Frozen molokhia', 'Frozen', 'g', '{}', 'none'),
('Spinach', 'Vegetables & fruit', 'g', '{}', 'none'),
('Cabbage', 'Vegetables & fruit', 'g', '{}', 'none'),
('Mushrooms', 'Vegetables & fruit', 'g', '{}', 'none'),
('Lettuce', 'Vegetables & fruit', 'pc', '{}', 'none'),
('Lemons', 'Vegetables & fruit', 'g', '{}', 'none'),
('Parsley', 'Vegetables & fruit', 'pc', '{}', 'none'),
('Mint', 'Vegetables & fruit', 'pc', '{}', 'none'),
('Bananas', 'Vegetables & fruit', 'g', '{}', 'none'),
('Tomato paste', 'Pantry', 'g', '{}', 'none'),
('Za''atar', 'Spices', 'g', '{sesame}', 'none'),
('Sumac', 'Spices', 'g', '{}', 'none'),
('Seven spices', 'Spices', 'g', '{}', 'none'),
('Chicken stock cubes', 'Pantry', 'pc', '{gluten}', 'meat'),
('Almonds', 'Pantry', 'g', '{nuts}', 'none'),
('Pine nuts', 'Pantry', 'g', '{nuts}', 'none'),
('Honey', 'Pantry', 'g', '{}', 'none'),
('Basil', 'Vegetables & fruit', 'pc', '{}', 'none'),
('Soy sauce', 'Pantry', 'ml', '{soy,gluten}', 'none');

UPDATE ingredients SET substitute_id = (SELECT id FROM ingredients WHERE name = 'Chicken thighs') WHERE name = 'Chicken breast';

UPDATE ingredients SET substitute_id = (SELECT id FROM ingredients WHERE name = 'Minced chicken') WHERE name = 'Minced beef';

UPDATE ingredients SET substitute_id = (SELECT id FROM ingredients WHERE name = 'Chicken thighs') WHERE name = 'Lamb shoulder';

UPDATE ingredients SET substitute_id = (SELECT id FROM ingredients WHERE name = 'Akkawi cheese') WHERE name = 'Halloumi cheese';

UPDATE ingredients SET substitute_id = (SELECT id FROM ingredients WHERE name = 'Egyptian rice') WHERE name = 'Basmati rice';

UPDATE ingredients SET substitute_id = (SELECT id FROM ingredients WHERE name = 'Bulgur') WHERE name = 'Freekeh';

UPDATE ingredients SET substitute_id = (SELECT id FROM ingredients WHERE name = 'Arabic bread') WHERE name = 'Taboon bread';

UPDATE ingredients SET substitute_id = (SELECT id FROM ingredients WHERE name = 'Arabic bread') WHERE name = 'Shrak bread';

UPDATE ingredients SET substitute_id = (SELECT id FROM ingredients WHERE name = 'Sunflower oil') WHERE name = 'Olive oil';

UPDATE ingredients SET substitute_id = (SELECT id FROM ingredients WHERE name = 'Almonds') WHERE name = 'Pine nuts';

INSERT INTO recipe_ingredients (recipe_id, ingredient_id, quantity) VALUES
((SELECT id FROM recipes WHERE title = 'Mansaf'), (SELECT id FROM ingredients WHERE name = 'Lamb shoulder'), 1500),
((SELECT id FROM recipes WHERE title = 'Mansaf'), (SELECT id FROM ingredients WHERE name = 'Jameed'), 250),
((SELECT id FROM recipes WHERE title = 'Mansaf'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 600),
((SELECT id FROM recipes WHERE title = 'Mansaf'), (SELECT id FROM ingredients WHERE name = 'Shrak bread'), 300),
((SELECT id FROM recipes WHERE title = 'Mansaf'), (SELECT id FROM ingredients WHERE name = 'Almonds'), 60),
((SELECT id FROM recipes WHERE title = 'Mansaf'), (SELECT id FROM ingredients WHERE name = 'Butter'), 50),
((SELECT id FROM recipes WHERE title = 'Mansaf'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 10),
((SELECT id FROM recipes WHERE title = 'Maqluba'), (SELECT id FROM ingredients WHERE name = 'Chicken thighs'), 1000),
((SELECT id FROM recipes WHERE title = 'Maqluba'), (SELECT id FROM ingredients WHERE name = 'Basmati rice'), 500),
((SELECT id FROM recipes WHERE title = 'Maqluba'), (SELECT id FROM ingredients WHERE name = 'Eggplant'), 700),
((SELECT id FROM recipes WHERE title = 'Maqluba'), (SELECT id FROM ingredients WHERE name = 'Cauliflower'), 600),
((SELECT id FROM recipes WHERE title = 'Maqluba'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 300),
((SELECT id FROM recipes WHERE title = 'Maqluba'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Maqluba'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 15),
((SELECT id FROM recipes WHERE title = 'Maqluba'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 250),
((SELECT id FROM recipes WHERE title = 'Maqluba'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 500),
((SELECT id FROM recipes WHERE title = 'Maqluba'), (SELECT id FROM ingredients WHERE name = 'Almonds'), 50),
((SELECT id FROM recipes WHERE title = 'Mujadara'), (SELECT id FROM ingredients WHERE name = 'Brown lentils'), 400),
((SELECT id FROM recipes WHERE title = 'Mujadara'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 250),
((SELECT id FROM recipes WHERE title = 'Mujadara'), (SELECT id FROM ingredients WHERE name = 'Onions'), 500),
((SELECT id FROM recipes WHERE title = 'Mujadara'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 80),
((SELECT id FROM recipes WHERE title = 'Mujadara'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 300),
((SELECT id FROM recipes WHERE title = 'Mujadara'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 300),
((SELECT id FROM recipes WHERE title = 'Mujadara'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 500),
((SELECT id FROM recipes WHERE title = 'Falafel Plate'), (SELECT id FROM ingredients WHERE name = 'Falafel mix'), 400),
((SELECT id FROM recipes WHERE title = 'Falafel Plate'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 300),
((SELECT id FROM recipes WHERE title = 'Falafel Plate'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 400),
((SELECT id FROM recipes WHERE title = 'Falafel Plate'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 200),
((SELECT id FROM recipes WHERE title = 'Falafel Plate'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 200),
((SELECT id FROM recipes WHERE title = 'Falafel Plate'), (SELECT id FROM ingredients WHERE name = 'Tahini'), 80),
((SELECT id FROM recipes WHERE title = 'Falafel Plate'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 50),
((SELECT id FROM recipes WHERE title = 'Hummus and Pita'), (SELECT id FROM ingredients WHERE name = 'Canned chickpeas'), 800),
((SELECT id FROM recipes WHERE title = 'Hummus and Pita'), (SELECT id FROM ingredients WHERE name = 'Tahini'), 120),
((SELECT id FROM recipes WHERE title = 'Hummus and Pita'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 100),
((SELECT id FROM recipes WHERE title = 'Hummus and Pita'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 10),
((SELECT id FROM recipes WHERE title = 'Hummus and Pita'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 30),
((SELECT id FROM recipes WHERE title = 'Hummus and Pita'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 400),
((SELECT id FROM recipes WHERE title = 'Hummus and Pita'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 1),
((SELECT id FROM recipes WHERE title = 'Chicken Shawarma Wrap'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 700),
((SELECT id FROM recipes WHERE title = 'Chicken Shawarma Wrap'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 500),
((SELECT id FROM recipes WHERE title = 'Chicken Shawarma Wrap'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 200),
((SELECT id FROM recipes WHERE title = 'Chicken Shawarma Wrap'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 20),
((SELECT id FROM recipes WHERE title = 'Chicken Shawarma Wrap'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 200),
((SELECT id FROM recipes WHERE title = 'Chicken Shawarma Wrap'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 100),
((SELECT id FROM recipes WHERE title = 'Chicken Shawarma Wrap'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 15),
((SELECT id FROM recipes WHERE title = 'Chicken Shawarma Wrap'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 40),
((SELECT id FROM recipes WHERE title = 'Lentil Soup'), (SELECT id FROM ingredients WHERE name = 'Red lentils'), 400),
((SELECT id FROM recipes WHERE title = 'Lentil Soup'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Lentil Soup'), (SELECT id FROM ingredients WHERE name = 'Carrots'), 200),
((SELECT id FROM recipes WHERE title = 'Lentil Soup'), (SELECT id FROM ingredients WHERE name = 'Potatoes'), 200),
((SELECT id FROM recipes WHERE title = 'Lentil Soup'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 10),
((SELECT id FROM recipes WHERE title = 'Lentil Soup'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 30),
((SELECT id FROM recipes WHERE title = 'Lentil Soup'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 100),
((SELECT id FROM recipes WHERE title = 'Lentil Soup'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 300),
((SELECT id FROM recipes WHERE title = 'Fattoush Salad'), (SELECT id FROM ingredients WHERE name = 'Lettuce'), 1),
((SELECT id FROM recipes WHERE title = 'Fattoush Salad'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 400),
((SELECT id FROM recipes WHERE title = 'Fattoush Salad'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 400),
((SELECT id FROM recipes WHERE title = 'Fattoush Salad'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 150),
((SELECT id FROM recipes WHERE title = 'Fattoush Salad'), (SELECT id FROM ingredients WHERE name = 'Mint'), 1),
((SELECT id FROM recipes WHERE title = 'Fattoush Salad'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 1),
((SELECT id FROM recipes WHERE title = 'Fattoush Salad'), (SELECT id FROM ingredients WHERE name = 'Sumac'), 15),
((SELECT id FROM recipes WHERE title = 'Fattoush Salad'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 60),
((SELECT id FROM recipes WHERE title = 'Fattoush Salad'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 300),
((SELECT id FROM recipes WHERE title = 'Fattoush Salad'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 100),
((SELECT id FROM recipes WHERE title = 'Shish Tawook'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 900),
((SELECT id FROM recipes WHERE title = 'Shish Tawook'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 200),
((SELECT id FROM recipes WHERE title = 'Shish Tawook'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 20),
((SELECT id FROM recipes WHERE title = 'Shish Tawook'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 100),
((SELECT id FROM recipes WHERE title = 'Shish Tawook'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 30),
((SELECT id FROM recipes WHERE title = 'Shish Tawook'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 400),
((SELECT id FROM recipes WHERE title = 'Shish Tawook'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 40),
((SELECT id FROM recipes WHERE title = 'Kofta Bil Tahini'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 800),
((SELECT id FROM recipes WHERE title = 'Kofta Bil Tahini'), (SELECT id FROM ingredients WHERE name = 'Potatoes'), 800),
((SELECT id FROM recipes WHERE title = 'Kofta Bil Tahini'), (SELECT id FROM ingredients WHERE name = 'Tahini'), 200),
((SELECT id FROM recipes WHERE title = 'Kofta Bil Tahini'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Kofta Bil Tahini'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 1),
((SELECT id FROM recipes WHERE title = 'Kofta Bil Tahini'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 150),
((SELECT id FROM recipes WHERE title = 'Kofta Bil Tahini'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 10),
((SELECT id FROM recipes WHERE title = 'Musakhan'), (SELECT id FROM ingredients WHERE name = 'Chicken thighs'), 1200),
((SELECT id FROM recipes WHERE title = 'Musakhan'), (SELECT id FROM ingredients WHERE name = 'Onions'), 1000),
((SELECT id FROM recipes WHERE title = 'Musakhan'), (SELECT id FROM ingredients WHERE name = 'Sumac'), 40),
((SELECT id FROM recipes WHERE title = 'Musakhan'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 200),
((SELECT id FROM recipes WHERE title = 'Musakhan'), (SELECT id FROM ingredients WHERE name = 'Taboon bread'), 600),
((SELECT id FROM recipes WHERE title = 'Musakhan'), (SELECT id FROM ingredients WHERE name = 'Almonds'), 50),
((SELECT id FROM recipes WHERE title = 'Shakshuka'), (SELECT id FROM ingredients WHERE name = 'Eggs'), 8),
((SELECT id FROM recipes WHERE title = 'Shakshuka'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 800),
((SELECT id FROM recipes WHERE title = 'Shakshuka'), (SELECT id FROM ingredients WHERE name = 'Onions'), 200),
((SELECT id FROM recipes WHERE title = 'Shakshuka'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 200),
((SELECT id FROM recipes WHERE title = 'Shakshuka'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 10),
((SELECT id FROM recipes WHERE title = 'Shakshuka'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 30),
((SELECT id FROM recipes WHERE title = 'Shakshuka'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 300),
((SELECT id FROM recipes WHERE title = 'Pasta Marinara'), (SELECT id FROM ingredients WHERE name = 'Spaghetti'), 500),
((SELECT id FROM recipes WHERE title = 'Pasta Marinara'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 800),
((SELECT id FROM recipes WHERE title = 'Pasta Marinara'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 50),
((SELECT id FROM recipes WHERE title = 'Pasta Marinara'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 15),
((SELECT id FROM recipes WHERE title = 'Pasta Marinara'), (SELECT id FROM ingredients WHERE name = 'Onions'), 100),
((SELECT id FROM recipes WHERE title = 'Pasta Marinara'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 40),
((SELECT id FROM recipes WHERE title = 'Pasta Marinara'), (SELECT id FROM ingredients WHERE name = 'Basil'), 1),
((SELECT id FROM recipes WHERE title = 'Grilled Chicken and Rice'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 800),
((SELECT id FROM recipes WHERE title = 'Grilled Chicken and Rice'), (SELECT id FROM ingredients WHERE name = 'Basmati rice'), 400),
((SELECT id FROM recipes WHERE title = 'Grilled Chicken and Rice'), (SELECT id FROM ingredients WHERE name = 'Carrots'), 200),
((SELECT id FROM recipes WHERE title = 'Grilled Chicken and Rice'), (SELECT id FROM ingredients WHERE name = 'Zucchini'), 300),
((SELECT id FROM recipes WHERE title = 'Grilled Chicken and Rice'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 50),
((SELECT id FROM recipes WHERE title = 'Grilled Chicken and Rice'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 30),
((SELECT id FROM recipes WHERE title = 'Vegetable Stir Fry'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 300),
((SELECT id FROM recipes WHERE title = 'Vegetable Stir Fry'), (SELECT id FROM ingredients WHERE name = 'Carrots'), 300),
((SELECT id FROM recipes WHERE title = 'Vegetable Stir Fry'), (SELECT id FROM ingredients WHERE name = 'Zucchini'), 300),
((SELECT id FROM recipes WHERE title = 'Vegetable Stir Fry'), (SELECT id FROM ingredients WHERE name = 'Mushrooms'), 250),
((SELECT id FROM recipes WHERE title = 'Vegetable Stir Fry'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 15),
((SELECT id FROM recipes WHERE title = 'Vegetable Stir Fry'), (SELECT id FROM ingredients WHERE name = 'Soy sauce'), 60),
((SELECT id FROM recipes WHERE title = 'Vegetable Stir Fry'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 40),
((SELECT id FROM recipes WHERE title = 'Foul medames'), (SELECT id FROM ingredients WHERE name = 'Canned fava beans'), 800),
((SELECT id FROM recipes WHERE title = 'Foul medames'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 30),
((SELECT id FROM recipes WHERE title = 'Foul medames'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 100),
((SELECT id FROM recipes WHERE title = 'Foul medames'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 10),
((SELECT id FROM recipes WHERE title = 'Foul medames'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 200),
((SELECT id FROM recipes WHERE title = 'Foul medames'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 400),
((SELECT id FROM recipes WHERE title = 'Labneh & za''atar plate'), (SELECT id FROM ingredients WHERE name = 'Labneh'), 300),
((SELECT id FROM recipes WHERE title = 'Labneh & za''atar plate'), (SELECT id FROM ingredients WHERE name = 'Za''atar'), 40),
((SELECT id FROM recipes WHERE title = 'Labneh & za''atar plate'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 60),
((SELECT id FROM recipes WHERE title = 'Labneh & za''atar plate'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 300),
((SELECT id FROM recipes WHERE title = 'Labneh & za''atar plate'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 300),
((SELECT id FROM recipes WHERE title = 'Labneh & za''atar plate'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 400),
((SELECT id FROM recipes WHERE title = 'Oats with banana & honey'), (SELECT id FROM ingredients WHERE name = 'Rolled oats'), 320),
((SELECT id FROM recipes WHERE title = 'Oats with banana & honey'), (SELECT id FROM ingredients WHERE name = 'Fresh milk'), 800),
((SELECT id FROM recipes WHERE title = 'Oats with banana & honey'), (SELECT id FROM ingredients WHERE name = 'Bananas'), 400),
((SELECT id FROM recipes WHERE title = 'Oats with banana & honey'), (SELECT id FROM ingredients WHERE name = 'Honey'), 60),
((SELECT id FROM recipes WHERE title = 'Cheese & vegetable omelette'), (SELECT id FROM ingredients WHERE name = 'Eggs'), 8),
((SELECT id FROM recipes WHERE title = 'Cheese & vegetable omelette'), (SELECT id FROM ingredients WHERE name = 'Akkawi cheese'), 150),
((SELECT id FROM recipes WHERE title = 'Cheese & vegetable omelette'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 200),
((SELECT id FROM recipes WHERE title = 'Cheese & vegetable omelette'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 150),
((SELECT id FROM recipes WHERE title = 'Cheese & vegetable omelette'), (SELECT id FROM ingredients WHERE name = 'Butter'), 30),
((SELECT id FROM recipes WHERE title = 'Cheese & vegetable omelette'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 300),
((SELECT id FROM recipes WHERE title = 'Manakish za''atar'), (SELECT id FROM ingredients WHERE name = 'Flour'), 500),
((SELECT id FROM recipes WHERE title = 'Manakish za''atar'), (SELECT id FROM ingredients WHERE name = 'Za''atar'), 80),
((SELECT id FROM recipes WHERE title = 'Manakish za''atar'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 120),
((SELECT id FROM recipes WHERE title = 'Manakish za''atar'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 200),
((SELECT id FROM recipes WHERE title = 'Manakish za''atar'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 200),
((SELECT id FROM recipes WHERE title = 'Grilled halloumi plate'), (SELECT id FROM ingredients WHERE name = 'Halloumi cheese'), 250),
((SELECT id FROM recipes WHERE title = 'Grilled halloumi plate'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 300),
((SELECT id FROM recipes WHERE title = 'Grilled halloumi plate'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 300),
((SELECT id FROM recipes WHERE title = 'Grilled halloumi plate'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 300),
((SELECT id FROM recipes WHERE title = 'Grilled halloumi plate'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 20),
((SELECT id FROM recipes WHERE title = 'Chicken shawarma bowls'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 800),
((SELECT id FROM recipes WHERE title = 'Chicken shawarma bowls'), (SELECT id FROM ingredients WHERE name = 'Basmati rice'), 400),
((SELECT id FROM recipes WHERE title = 'Chicken shawarma bowls'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 300),
((SELECT id FROM recipes WHERE title = 'Chicken shawarma bowls'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 20),
((SELECT id FROM recipes WHERE title = 'Chicken shawarma bowls'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 200),
((SELECT id FROM recipes WHERE title = 'Chicken shawarma bowls'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 200),
((SELECT id FROM recipes WHERE title = 'Chicken shawarma bowls'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 100),
((SELECT id FROM recipes WHERE title = 'Chicken shawarma bowls'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 15),
((SELECT id FROM recipes WHERE title = 'Chicken shawarma bowls'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 40),
((SELECT id FROM recipes WHERE title = 'Kofta bil saniyeh'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 800),
((SELECT id FROM recipes WHERE title = 'Kofta bil saniyeh'), (SELECT id FROM ingredients WHERE name = 'Potatoes'), 800),
((SELECT id FROM recipes WHERE title = 'Kofta bil saniyeh'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 600),
((SELECT id FROM recipes WHERE title = 'Kofta bil saniyeh'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Kofta bil saniyeh'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 1),
((SELECT id FROM recipes WHERE title = 'Kofta bil saniyeh'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 70),
((SELECT id FROM recipes WHERE title = 'Kofta bil saniyeh'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 10),
((SELECT id FROM recipes WHERE title = 'Kofta bil saniyeh'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 300),
((SELECT id FROM recipes WHERE title = 'Kousa mahshi'), (SELECT id FROM ingredients WHERE name = 'Zucchini'), 1500),
((SELECT id FROM recipes WHERE title = 'Kousa mahshi'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 300),
((SELECT id FROM recipes WHERE title = 'Kousa mahshi'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 400),
((SELECT id FROM recipes WHERE title = 'Kousa mahshi'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 500),
((SELECT id FROM recipes WHERE title = 'Kousa mahshi'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 70),
((SELECT id FROM recipes WHERE title = 'Kousa mahshi'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 15),
((SELECT id FROM recipes WHERE title = 'Kousa mahshi'), (SELECT id FROM ingredients WHERE name = 'Mint'), 1),
((SELECT id FROM recipes WHERE title = 'Kousa mahshi'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 10),
((SELECT id FROM recipes WHERE title = 'Freekeh soup with chicken'), (SELECT id FROM ingredients WHERE name = 'Freekeh'), 300),
((SELECT id FROM recipes WHERE title = 'Freekeh soup with chicken'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 500),
((SELECT id FROM recipes WHERE title = 'Freekeh soup with chicken'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Freekeh soup with chicken'), (SELECT id FROM ingredients WHERE name = 'Chicken stock cubes'), 2),
((SELECT id FROM recipes WHERE title = 'Freekeh soup with chicken'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 10),
((SELECT id FROM recipes WHERE title = 'Freekeh soup with chicken'), (SELECT id FROM ingredients WHERE name = 'Butter'), 20),
((SELECT id FROM recipes WHERE title = 'Chicken kabsa'), (SELECT id FROM ingredients WHERE name = 'Chicken thighs'), 1000),
((SELECT id FROM recipes WHERE title = 'Chicken kabsa'), (SELECT id FROM ingredients WHERE name = 'Basmati rice'), 600),
((SELECT id FROM recipes WHERE title = 'Chicken kabsa'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 300),
((SELECT id FROM recipes WHERE title = 'Chicken kabsa'), (SELECT id FROM ingredients WHERE name = 'Onions'), 200),
((SELECT id FROM recipes WHERE title = 'Chicken kabsa'), (SELECT id FROM ingredients WHERE name = 'Carrots'), 150),
((SELECT id FROM recipes WHERE title = 'Chicken kabsa'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 50),
((SELECT id FROM recipes WHERE title = 'Chicken kabsa'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 20),
((SELECT id FROM recipes WHERE title = 'Chicken kabsa'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 40),
((SELECT id FROM recipes WHERE title = 'Chicken kabsa'), (SELECT id FROM ingredients WHERE name = 'Almonds'), 40),
((SELECT id FROM recipes WHERE title = 'Tuna tomato pasta'), (SELECT id FROM ingredients WHERE name = 'Spaghetti'), 500),
((SELECT id FROM recipes WHERE title = 'Tuna tomato pasta'), (SELECT id FROM ingredients WHERE name = 'Canned tuna'), 480),
((SELECT id FROM recipes WHERE title = 'Tuna tomato pasta'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 600),
((SELECT id FROM recipes WHERE title = 'Tuna tomato pasta'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 15),
((SELECT id FROM recipes WHERE title = 'Tuna tomato pasta'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 40),
((SELECT id FROM recipes WHERE title = 'Tuna tomato pasta'), (SELECT id FROM ingredients WHERE name = 'Onions'), 100),
((SELECT id FROM recipes WHERE title = 'Fasolia with rice'), (SELECT id FROM ingredients WHERE name = 'Green beans'), 800),
((SELECT id FROM recipes WHERE title = 'Fasolia with rice'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 300),
((SELECT id FROM recipes WHERE title = 'Fasolia with rice'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 500),
((SELECT id FROM recipes WHERE title = 'Fasolia with rice'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 70),
((SELECT id FROM recipes WHERE title = 'Fasolia with rice'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Fasolia with rice'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 15),
((SELECT id FROM recipes WHERE title = 'Fasolia with rice'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 400),
((SELECT id FROM recipes WHERE title = 'Fasolia with rice'), (SELECT id FROM ingredients WHERE name = 'Vermicelli'), 50),
((SELECT id FROM recipes WHERE title = 'Fasolia with rice'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 30),
((SELECT id FROM recipes WHERE title = 'Bamia with rice'), (SELECT id FROM ingredients WHERE name = 'Frozen okra'), 800),
((SELECT id FROM recipes WHERE title = 'Bamia with rice'), (SELECT id FROM ingredients WHERE name = 'Lamb shoulder'), 400),
((SELECT id FROM recipes WHERE title = 'Bamia with rice'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 500),
((SELECT id FROM recipes WHERE title = 'Bamia with rice'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 70),
((SELECT id FROM recipes WHERE title = 'Bamia with rice'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 20),
((SELECT id FROM recipes WHERE title = 'Bamia with rice'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 400),
((SELECT id FROM recipes WHERE title = 'Bamia with rice'), (SELECT id FROM ingredients WHERE name = 'Vermicelli'), 50),
((SELECT id FROM recipes WHERE title = 'Molokhia with chicken'), (SELECT id FROM ingredients WHERE name = 'Frozen molokhia'), 800),
((SELECT id FROM recipes WHERE title = 'Molokhia with chicken'), (SELECT id FROM ingredients WHERE name = 'Chicken thighs'), 800),
((SELECT id FROM recipes WHERE title = 'Molokhia with chicken'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 30),
((SELECT id FROM recipes WHERE title = 'Molokhia with chicken'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 100),
((SELECT id FROM recipes WHERE title = 'Molokhia with chicken'), (SELECT id FROM ingredients WHERE name = 'Chicken stock cubes'), 2),
((SELECT id FROM recipes WHERE title = 'Molokhia with chicken'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 400),
((SELECT id FROM recipes WHERE title = 'Molokhia with chicken'), (SELECT id FROM ingredients WHERE name = 'Vermicelli'), 50),
((SELECT id FROM recipes WHERE title = 'Molokhia with chicken'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 30),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 600),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Lettuce'), 1),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 400),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 400),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 150),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Mint'), 1),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 1),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Sumac'), 15),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 60),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 200),
((SELECT id FROM recipes WHERE title = 'Fattoush with grilled chicken'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 100),
((SELECT id FROM recipes WHERE title = 'Tabbouleh & falafel plate'), (SELECT id FROM ingredients WHERE name = 'Falafel mix'), 400),
((SELECT id FROM recipes WHERE title = 'Tabbouleh & falafel plate'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 300),
((SELECT id FROM recipes WHERE title = 'Tabbouleh & falafel plate'), (SELECT id FROM ingredients WHERE name = 'Bulgur'), 120),
((SELECT id FROM recipes WHERE title = 'Tabbouleh & falafel plate'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 3),
((SELECT id FROM recipes WHERE title = 'Tabbouleh & falafel plate'), (SELECT id FROM ingredients WHERE name = 'Mint'), 1),
((SELECT id FROM recipes WHERE title = 'Tabbouleh & falafel plate'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 400),
((SELECT id FROM recipes WHERE title = 'Tabbouleh & falafel plate'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 150),
((SELECT id FROM recipes WHERE title = 'Tabbouleh & falafel plate'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 60),
((SELECT id FROM recipes WHERE title = 'Tabbouleh & falafel plate'), (SELECT id FROM ingredients WHERE name = 'Tahini'), 80),
((SELECT id FROM recipes WHERE title = 'Tabbouleh & falafel plate'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 300),
((SELECT id FROM recipes WHERE title = 'Mnazaleh with rice'), (SELECT id FROM ingredients WHERE name = 'Eggplant'), 800),
((SELECT id FROM recipes WHERE title = 'Mnazaleh with rice'), (SELECT id FROM ingredients WHERE name = 'Canned chickpeas'), 400),
((SELECT id FROM recipes WHERE title = 'Mnazaleh with rice'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 600),
((SELECT id FROM recipes WHERE title = 'Mnazaleh with rice'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Mnazaleh with rice'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 15),
((SELECT id FROM recipes WHERE title = 'Mnazaleh with rice'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 60),
((SELECT id FROM recipes WHERE title = 'Mnazaleh with rice'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 400),
((SELECT id FROM recipes WHERE title = 'Spinach fatayer'), (SELECT id FROM ingredients WHERE name = 'Flour'), 500),
((SELECT id FROM recipes WHERE title = 'Spinach fatayer'), (SELECT id FROM ingredients WHERE name = 'Spinach'), 600),
((SELECT id FROM recipes WHERE title = 'Spinach fatayer'), (SELECT id FROM ingredients WHERE name = 'Onions'), 200),
((SELECT id FROM recipes WHERE title = 'Spinach fatayer'), (SELECT id FROM ingredients WHERE name = 'Sumac'), 15),
((SELECT id FROM recipes WHERE title = 'Spinach fatayer'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 100),
((SELECT id FROM recipes WHERE title = 'Spinach fatayer'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 100),
((SELECT id FROM recipes WHERE title = 'Spinach fatayer'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 400),
((SELECT id FROM recipes WHERE title = 'Batata w bayd'), (SELECT id FROM ingredients WHERE name = 'Potatoes'), 800),
((SELECT id FROM recipes WHERE title = 'Batata w bayd'), (SELECT id FROM ingredients WHERE name = 'Eggs'), 8),
((SELECT id FROM recipes WHERE title = 'Batata w bayd'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Batata w bayd'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 60),
((SELECT id FROM recipes WHERE title = 'Batata w bayd'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 300),
((SELECT id FROM recipes WHERE title = 'Batata w bayd'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 300),
((SELECT id FROM recipes WHERE title = 'Batata w bayd'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 300),
((SELECT id FROM recipes WHERE title = 'Chickpea & potato stew'), (SELECT id FROM ingredients WHERE name = 'Canned chickpeas'), 800),
((SELECT id FROM recipes WHERE title = 'Chickpea & potato stew'), (SELECT id FROM ingredients WHERE name = 'Potatoes'), 600),
((SELECT id FROM recipes WHERE title = 'Chickpea & potato stew'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 500),
((SELECT id FROM recipes WHERE title = 'Chickpea & potato stew'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Chickpea & potato stew'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 15),
((SELECT id FROM recipes WHERE title = 'Chickpea & potato stew'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 10),
((SELECT id FROM recipes WHERE title = 'Chickpea & potato stew'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 40),
((SELECT id FROM recipes WHERE title = 'Chickpea & potato stew'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 400),
((SELECT id FROM recipes WHERE title = 'Chicken & mushroom pasta'), (SELECT id FROM ingredients WHERE name = 'Spaghetti'), 500),
((SELECT id FROM recipes WHERE title = 'Chicken & mushroom pasta'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 500),
((SELECT id FROM recipes WHERE title = 'Chicken & mushroom pasta'), (SELECT id FROM ingredients WHERE name = 'Mushrooms'), 500),
((SELECT id FROM recipes WHERE title = 'Chicken & mushroom pasta'), (SELECT id FROM ingredients WHERE name = 'Fresh milk'), 400),
((SELECT id FROM recipes WHERE title = 'Chicken & mushroom pasta'), (SELECT id FROM ingredients WHERE name = 'Butter'), 40),
((SELECT id FROM recipes WHERE title = 'Chicken & mushroom pasta'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 15),
((SELECT id FROM recipes WHERE title = 'Malfouf (cabbage rolls)'), (SELECT id FROM ingredients WHERE name = 'Cabbage'), 1500),
((SELECT id FROM recipes WHERE title = 'Malfouf (cabbage rolls)'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 400),
((SELECT id FROM recipes WHERE title = 'Malfouf (cabbage rolls)'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 400),
((SELECT id FROM recipes WHERE title = 'Malfouf (cabbage rolls)'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 30),
((SELECT id FROM recipes WHERE title = 'Malfouf (cabbage rolls)'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 150),
((SELECT id FROM recipes WHERE title = 'Malfouf (cabbage rolls)'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 300),
((SELECT id FROM recipes WHERE title = 'Malfouf (cabbage rolls)'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 10),
((SELECT id FROM recipes WHERE title = 'Sheikh al-mahshi'), (SELECT id FROM ingredients WHERE name = 'Eggplant'), 1200),
((SELECT id FROM recipes WHERE title = 'Sheikh al-mahshi'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 500),
((SELECT id FROM recipes WHERE title = 'Sheikh al-mahshi'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Sheikh al-mahshi'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 500),
((SELECT id FROM recipes WHERE title = 'Sheikh al-mahshi'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 70),
((SELECT id FROM recipes WHERE title = 'Sheikh al-mahshi'), (SELECT id FROM ingredients WHERE name = 'Pine nuts'), 30),
((SELECT id FROM recipes WHERE title = 'Sheikh al-mahshi'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 200),
((SELECT id FROM recipes WHERE title = 'Sheikh al-mahshi'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 400),
((SELECT id FROM recipes WHERE title = 'Vegetable rice with laban'), (SELECT id FROM ingredients WHERE name = 'Basmati rice'), 500),
((SELECT id FROM recipes WHERE title = 'Vegetable rice with laban'), (SELECT id FROM ingredients WHERE name = 'Carrots'), 300),
((SELECT id FROM recipes WHERE title = 'Vegetable rice with laban'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 200),
((SELECT id FROM recipes WHERE title = 'Vegetable rice with laban'), (SELECT id FROM ingredients WHERE name = 'Zucchini'), 300),
((SELECT id FROM recipes WHERE title = 'Vegetable rice with laban'), (SELECT id FROM ingredients WHERE name = 'Onions'), 150),
((SELECT id FROM recipes WHERE title = 'Vegetable rice with laban'), (SELECT id FROM ingredients WHERE name = 'Butter'), 40),
((SELECT id FROM recipes WHERE title = 'Vegetable rice with laban'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 500),
((SELECT id FROM recipes WHERE title = 'Vegetable rice with laban'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 10);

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

INSERT INTO users (name, email, password_hash, role) VALUES
('Carrefour Manager', 'carrefour@mealplan.local', '$2b$10$yVYJN1ngeu.I6Yg1uNblou7Agtp9eDBOwG1uID1wpRYpKIHRFcgHu', 'supermarket'),
('Cozmo Manager', 'cozmo@mealplan.local', '$2b$10$yVYJN1ngeu.I6Yg1uNblou7Agtp9eDBOwG1uID1wpRYpKIHRFcgHu', 'supermarket'),
('Safeway Manager', 'safeway@mealplan.local', '$2b$10$yVYJN1ngeu.I6Yg1uNblou7Agtp9eDBOwG1uID1wpRYpKIHRFcgHu', 'supermarket'),
('Sameh Mall Manager', 'samehmall@mealplan.local', '$2b$10$yVYJN1ngeu.I6Yg1uNblou7Agtp9eDBOwG1uID1wpRYpKIHRFcgHu', 'supermarket'),
('Al-Salam Market Manager', 'alsalam@mealplan.local', '$2b$10$yVYJN1ngeu.I6Yg1uNblou7Agtp9eDBOwG1uID1wpRYpKIHRFcgHu', 'supermarket');

INSERT INTO supermarkets (owner_id, name, branch, city, status) VALUES
((SELECT id FROM users WHERE email = 'carrefour@mealplan.local'), 'Carrefour', 'City Mall', 'Amman', 'active'),
((SELECT id FROM users WHERE email = 'cozmo@mealplan.local'), 'Cozmo', 'Sweifieh', 'Amman', 'active'),
((SELECT id FROM users WHERE email = 'safeway@mealplan.local'), 'Safeway', 'Shmeisani', 'Amman', 'active'),
((SELECT id FROM users WHERE email = 'samehmall@mealplan.local'), 'Sameh Mall', 'Zarqa', 'Zarqa', 'active'),
((SELECT id FROM users WHERE email = 'alsalam@mealplan.local'), 'Al-Salam Market', 'Irbid', 'Irbid', 'pending');

INSERT INTO products (supermarket_id, ingredient_id, name, pack_label, pack_size, price, stock) VALUES
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 'Fresh chicken breast fillet', '1 kg', 1000, 4.4, 55),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Chicken thighs'), 'Fresh chicken thighs', '1 kg', 1000, 3.15, 89),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 'Local minced beef', '500 g', 500, 4.2, 120),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Minced chicken'), 'Minced chicken', '500 g', 500, 2.6, 104),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Lamb shoulder'), 'Local lamb shoulder', '1 kg', 1000, 10.75, 67),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Canned tuna'), 'Light tuna in oil', '160 g', 160, 0.95, 22),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Eggs'), 'Fresh eggs tray', '30 pcs', 30, 3.15, 144),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Fresh milk'), 'Full cream fresh milk', '1 L', 1000, 0.95, 86),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 'Plain yogurt laban', '1 kg', 1000, 1.15, 105),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Labneh'), 'Labneh', '500 g', 500, 1.65, 142),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Akkawi cheese'), 'Akkawi white cheese', '500 g', 500, 2.55, 132),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Halloumi cheese'), 'Halloumi cheese', '250 g', 250, 2.05, 56),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Butter'), 'Unsalted butter', '200 g', 200, 1.55, 146),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Jameed'), 'Karaki jameed (dried yogurt)', '250 g', 250, 3.25, 137),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Basmati rice'), 'Basmati rice', '1 kg', 1000, 1.7, 93),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 'Egyptian short-grain rice', '1 kg', 1000, 1.05, 42),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Bulgur'), 'Fine bulgur', '1 kg', 1000, 0.9, 3),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Freekeh'), 'Green freekeh', '1 kg', 1000, 2.35, 144),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Red lentils'), 'Split red lentils', '1 kg', 1000, 1.2, 71),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Brown lentils'), 'Whole brown lentils', '1 kg', 1000, 1.25, 74),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Canned chickpeas'), 'Boiled chickpeas can', '400 g', 400, 0.45, 100),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Canned fava beans'), 'Foul medames can', '400 g', 400, 0.45, 79),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Spaghetti'), 'Spaghetti No. 5', '500 g', 500, 0.55, 103),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Vermicelli'), 'Vermicelli (shairieh)', '500 g', 500, 0.5, 111),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Flour'), 'All-purpose flour', '1 kg', 1000, 0.55, 114),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Rolled oats'), 'Rolled oats', '500 g', 500, 1.25, 64),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 'Arabic bread (khubz)', '1 kg bag', 1000, 0.4, 126),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Taboon bread'), 'Taboon bread', '600 g', 600, 0.75, 7),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Shrak bread'), 'Shrak bread', '500 g', 500, 0.6, 36),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Falafel mix'), 'Falafel mix', '400 g', 400, 1.05, 45),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Tahini'), 'Tahini', '400 g', 400, 1.6, 78),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 'Jordanian extra virgin olive oil', '1 L', 1000, 5.55, 144),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 'Sunflower oil', '1.8 L', 1800, 2.45, 138),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 'Tomatoes', '1 kg', 1000, 0.6, 53),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 'Cucumbers', '1 kg', 1000, 0.55, 25),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Onions'), 'Red onions', '1 kg', 1000, 0.45, 47),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Potatoes'), 'Potatoes', '1 kg', 1000, 0.5, 111),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 'Garlic', '250 g', 250, 0.55, 47),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Eggplant'), 'Eggplant', '1 kg', 1000, 0.6, 31),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Cauliflower'), 'Cauliflower', '1 head', 1200, 0.8, 0),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Zucchini'), 'Zucchini (kousa)', '1 kg', 1000, 0.75, 144),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 'Bell peppers', '1 kg', 1000, 1.15, 41),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Carrots'), 'Carrots', '1 kg', 1000, 0.5, 110),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Green beans'), 'Green beans', '1 kg', 1000, 1.1, 44),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Frozen okra'), 'Frozen baby okra', '400 g', 400, 0.95, 7),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Frozen molokhia'), 'Frozen chopped molokhia', '400 g', 400, 1, 84),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Spinach'), 'Fresh spinach', '500 g', 500, 0.65, 8),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Cabbage'), 'White cabbage', '1 head', 1500, 0.6, 140),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Mushrooms'), 'White mushrooms', '250 g', 250, 1, 135),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Lettuce'), 'Romaine lettuce', '1 head', 1, 0.4, 122),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 'Lemons', '1 kg', 1000, 0.9, 116),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 'Parsley bunch', '1 bunch', 1, 0.15, 47),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Mint'), 'Mint bunch', '1 bunch', 1, 0.15, 93),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Bananas'), 'Bananas', '1 kg', 1000, 0.95, 117),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 'Tomato paste', '400 g', 400, 0.7, 74),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Za''atar'), 'Jordanian za''atar', '250 g', 250, 1.45, 152),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Sumac'), 'Sumac', '100 g', 100, 0.7, 137),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 'Seven spices (baharat)', '100 g', 100, 0.6, 105),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Chicken stock cubes'), 'Chicken stock cubes', '8 cubes', 8, 0.75, 93),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Almonds'), 'Blanched almonds', '200 g', 200, 2.25, 82),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Pine nuts'), 'Pine nuts', '100 g', 100, 3.4, 38),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Honey'), 'Natural honey', '500 g', 500, 3.05, 93),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Basil'), 'Basil bunch', '1 bunch', 1, 0.35, 65),
((SELECT id FROM supermarkets WHERE name = 'Carrefour'), (SELECT id FROM ingredients WHERE name = 'Soy sauce'), 'Soy sauce', '250 ml', 250, 1.2, 0),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 'Fresh chicken breast fillet', '1 kg', 1000, 4.9, 43),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Chicken thighs'), 'Fresh chicken thighs', '1 kg', 1000, 3.5, 48),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 'Local minced beef', '500 g', 500, 4.65, 25),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Minced chicken'), 'Minced chicken', '500 g', 500, 2.85, 143),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Lamb shoulder'), 'Local lamb shoulder', '1 kg', 1000, 11.7, 149),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Canned tuna'), 'Light tuna in oil', '160 g', 160, 1, 99),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Eggs'), 'Fresh eggs tray', '30 pcs', 30, 3.4, 20),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Fresh milk'), 'Full cream fresh milk', '1 L', 1000, 1, 1),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 'Plain yogurt laban', '1 kg', 1000, 1.15, 0),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Labneh'), 'Labneh', '500 g', 500, 1.8, 41),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Akkawi cheese'), 'Akkawi white cheese', '500 g', 500, 2.75, 109),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Halloumi cheese'), 'Halloumi cheese', '250 g', 250, 2.2, 154),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Butter'), 'Unsalted butter', '200 g', 200, 1.65, 123),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Basmati rice'), 'Basmati rice', '1 kg', 1000, 1.85, 23),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 'Egyptian short-grain rice', '1 kg', 1000, 1.1, 151),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Bulgur'), 'Fine bulgur', '1 kg', 1000, 0.9, 86),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Freekeh'), 'Green freekeh', '1 kg', 1000, 2.5, 99),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Red lentils'), 'Split red lentils', '1 kg', 1000, 1.25, 3),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Brown lentils'), 'Whole brown lentils', '1 kg', 1000, 1.35, 82),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Canned chickpeas'), 'Boiled chickpeas can', '400 g', 400, 0.5, 4),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Canned fava beans'), 'Foul medames can', '400 g', 400, 0.5, 0),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Spaghetti'), 'Spaghetti No. 5', '500 g', 500, 0.55, 27),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Vermicelli'), 'Vermicelli (shairieh)', '500 g', 500, 0.55, 123),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Flour'), 'All-purpose flour', '1 kg', 1000, 0.6, 134),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Rolled oats'), 'Rolled oats', '500 g', 500, 1.4, 107),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 'Arabic bread (khubz)', '1 kg bag', 1000, 0.45, 71),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Taboon bread'), 'Taboon bread', '600 g', 600, 0.8, 94),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Falafel mix'), 'Falafel mix', '400 g', 400, 1.2, 103),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Tahini'), 'Tahini', '400 g', 400, 1.75, 133),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 'Jordanian extra virgin olive oil', '1 L', 1000, 6.15, 83),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 'Sunflower oil', '1.8 L', 1800, 2.7, 65),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 'Tomatoes', '1 kg', 1000, 0.65, 138),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 'Cucumbers', '1 kg', 1000, 0.6, 148),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Onions'), 'Red onions', '1 kg', 1000, 0.5, 48),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Potatoes'), 'Potatoes', '1 kg', 1000, 0.55, 8),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 'Garlic', '250 g', 250, 0.6, 114),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Eggplant'), 'Eggplant', '1 kg', 1000, 0.65, 137),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Cauliflower'), 'Cauliflower', '1 head', 1200, 0.85, 52),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Zucchini'), 'Zucchini (kousa)', '1 kg', 1000, 0.8, 70),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 'Bell peppers', '1 kg', 1000, 1.25, 47),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Carrots'), 'Carrots', '1 kg', 1000, 0.55, 62),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Green beans'), 'Green beans', '1 kg', 1000, 1.2, 31),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Frozen okra'), 'Frozen baby okra', '400 g', 400, 1, 15),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Frozen molokhia'), 'Frozen chopped molokhia', '400 g', 400, 1.05, 18),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Spinach'), 'Fresh spinach', '500 g', 500, 0.75, 39),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Cabbage'), 'White cabbage', '1 head', 1500, 0.65, 112),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Mushrooms'), 'White mushrooms', '250 g', 250, 1.1, 6),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Lettuce'), 'Romaine lettuce', '1 head', 1, 0.4, 97),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 'Lemons', '1 kg', 1000, 1, 61),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 'Parsley bunch', '1 bunch', 1, 0.15, 91),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Mint'), 'Mint bunch', '1 bunch', 1, 0.15, 113),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Bananas'), 'Bananas', '1 kg', 1000, 1.05, 29),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 'Tomato paste', '400 g', 400, 0.75, 46),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Za''atar'), 'Jordanian za''atar', '250 g', 250, 1.65, 46),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Sumac'), 'Sumac', '100 g', 100, 0.7, 128),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 'Seven spices (baharat)', '100 g', 100, 0.65, 22),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Chicken stock cubes'), 'Chicken stock cubes', '8 cubes', 8, 0.8, 125),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Almonds'), 'Blanched almonds', '200 g', 200, 2.4, 29),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Pine nuts'), 'Pine nuts', '100 g', 100, 3.9, 130),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Honey'), 'Natural honey', '500 g', 500, 3.2, 125),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Basil'), 'Basil bunch', '1 bunch', 1, 0.4, 135),
((SELECT id FROM supermarkets WHERE name = 'Cozmo'), (SELECT id FROM ingredients WHERE name = 'Soy sauce'), 'Soy sauce', '250 ml', 250, 1.25, 36),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 'Fresh chicken breast fillet', '1 kg', 1000, 4.7, 148),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Chicken thighs'), 'Fresh chicken thighs', '1 kg', 1000, 3.25, 3),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 'Local minced beef', '500 g', 500, 4.6, 148),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Minced chicken'), 'Minced chicken', '500 g', 500, 2.7, 19),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Lamb shoulder'), 'Local lamb shoulder', '1 kg', 1000, 11, 34),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Canned tuna'), 'Light tuna in oil', '160 g', 160, 1, 46),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Eggs'), 'Fresh eggs tray', '30 pcs', 30, 3.15, 1),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Fresh milk'), 'Full cream fresh milk', '1 L', 1000, 1, 128),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 'Plain yogurt laban', '1 kg', 1000, 1.2, 113),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Labneh'), 'Labneh', '500 g', 500, 1.7, 150),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Akkawi cheese'), 'Akkawi white cheese', '500 g', 500, 2.8, 114),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Halloumi cheese'), 'Halloumi cheese', '250 g', 250, 2.2, 38),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Butter'), 'Unsalted butter', '200 g', 200, 1.55, 105),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Jameed'), 'Karaki jameed (dried yogurt)', '250 g', 250, 3.4, 69),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Basmati rice'), 'Basmati rice', '1 kg', 1000, 1.85, 24),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 'Egyptian short-grain rice', '1 kg', 1000, 1.05, 63),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Bulgur'), 'Fine bulgur', '1 kg', 1000, 0.85, 32),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Red lentils'), 'Split red lentils', '1 kg', 1000, 1.2, 0),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Brown lentils'), 'Whole brown lentils', '1 kg', 1000, 1.35, 21),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Canned chickpeas'), 'Boiled chickpeas can', '400 g', 400, 0.5, 71),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Canned fava beans'), 'Foul medames can', '400 g', 400, 0.5, 16),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Spaghetti'), 'Spaghetti No. 5', '500 g', 500, 0.6, 104),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Vermicelli'), 'Vermicelli (shairieh)', '500 g', 500, 0.5, 0),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Flour'), 'All-purpose flour', '1 kg', 1000, 0.55, 120),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Rolled oats'), 'Rolled oats', '500 g', 500, 1.3, 128),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 'Arabic bread (khubz)', '1 kg bag', 1000, 0.4, 56),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Taboon bread'), 'Taboon bread', '600 g', 600, 0.75, 136),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Shrak bread'), 'Shrak bread', '500 g', 500, 0.65, 136),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Falafel mix'), 'Falafel mix', '400 g', 400, 1.2, 121),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Tahini'), 'Tahini', '400 g', 400, 1.75, 54),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 'Jordanian extra virgin olive oil', '1 L', 1000, 5.85, 135),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 'Sunflower oil', '1.8 L', 1800, 2.45, 107),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 'Tomatoes', '1 kg', 1000, 0.65, 126),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 'Cucumbers', '1 kg', 1000, 0.6, 2),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Onions'), 'Red onions', '1 kg', 1000, 0.45, 0),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Potatoes'), 'Potatoes', '1 kg', 1000, 0.55, 102),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 'Garlic', '250 g', 250, 0.6, 128),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Eggplant'), 'Eggplant', '1 kg', 1000, 0.6, 79),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Cauliflower'), 'Cauliflower', '1 head', 1200, 0.85, 120),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Zucchini'), 'Zucchini (kousa)', '1 kg', 1000, 0.8, 84),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 'Bell peppers', '1 kg', 1000, 1.25, 123),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Carrots'), 'Carrots', '1 kg', 1000, 0.5, 100),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Green beans'), 'Green beans', '1 kg', 1000, 1.15, 94),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Frozen okra'), 'Frozen baby okra', '400 g', 400, 1, 95),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Frozen molokhia'), 'Frozen chopped molokhia', '400 g', 400, 1.05, 37),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Spinach'), 'Fresh spinach', '500 g', 500, 0.7, 3),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Cabbage'), 'White cabbage', '1 head', 1500, 0.65, 105),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Mushrooms'), 'White mushrooms', '250 g', 250, 1.1, 70),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Lettuce'), 'Romaine lettuce', '1 head', 1, 0.4, 22),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 'Lemons', '1 kg', 1000, 0.95, 27),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 'Parsley bunch', '1 bunch', 1, 0.15, 79),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Mint'), 'Mint bunch', '1 bunch', 1, 0.15, 53),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Bananas'), 'Bananas', '1 kg', 1000, 1, 43),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 'Tomato paste', '400 g', 400, 0.75, 100),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Za''atar'), 'Jordanian za''atar', '250 g', 250, 1.6, 124),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Sumac'), 'Sumac', '100 g', 100, 0.7, 110),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 'Seven spices (baharat)', '100 g', 100, 0.6, 118),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Chicken stock cubes'), 'Chicken stock cubes', '8 cubes', 8, 0.8, 150),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Almonds'), 'Blanched almonds', '200 g', 200, 2.25, 20),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Pine nuts'), 'Pine nuts', '100 g', 100, 3.55, 134),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Honey'), 'Natural honey', '500 g', 500, 3.25, 91),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Basil'), 'Basil bunch', '1 bunch', 1, 0.35, 123),
((SELECT id FROM supermarkets WHERE name = 'Safeway'), (SELECT id FROM ingredients WHERE name = 'Soy sauce'), 'Soy sauce', '250 ml', 250, 1.25, 110),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 'Fresh chicken breast fillet', '1 kg', 1000, 4.3, 57),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Chicken thighs'), 'Fresh chicken thighs', '1 kg', 1000, 2.85, 87),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 'Local minced beef', '500 g', 500, 4, 110),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Minced chicken'), 'Minced chicken', '500 g', 500, 2.35, 152),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Lamb shoulder'), 'Local lamb shoulder', '1 kg', 1000, 10.05, 94),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Canned tuna'), 'Light tuna in oil', '160 g', 160, 0.85, 94),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Eggs'), 'Fresh eggs tray', '30 pcs', 30, 2.85, 0),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Fresh milk'), 'Full cream fresh milk', '1 L', 1000, 0.9, 151),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 'Plain yogurt laban', '1 kg', 1000, 1, 146),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Labneh'), 'Labneh', '500 g', 500, 1.55, 42),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Akkawi cheese'), 'Akkawi white cheese', '500 g', 500, 2.35, 75),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Butter'), 'Unsalted butter', '200 g', 200, 1.4, 124),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Jameed'), 'Karaki jameed (dried yogurt)', '250 g', 250, 3.1, 3),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Basmati rice'), 'Basmati rice', '1 kg', 1000, 1.65, 59),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 'Egyptian short-grain rice', '1 kg', 1000, 0.95, 3),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Bulgur'), 'Fine bulgur', '1 kg', 1000, 0.8, 85),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Freekeh'), 'Green freekeh', '1 kg', 1000, 2.25, 102),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Red lentils'), 'Split red lentils', '1 kg', 1000, 1.15, 79),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Brown lentils'), 'Whole brown lentils', '1 kg', 1000, 1.2, 105),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Canned chickpeas'), 'Boiled chickpeas can', '400 g', 400, 0.4, 22),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Canned fava beans'), 'Foul medames can', '400 g', 400, 0.4, 0),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Spaghetti'), 'Spaghetti No. 5', '500 g', 500, 0.55, 2),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Vermicelli'), 'Vermicelli (shairieh)', '500 g', 500, 0.45, 53),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Flour'), 'All-purpose flour', '1 kg', 1000, 0.5, 57),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Rolled oats'), 'Rolled oats', '500 g', 500, 1.15, 17),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 'Arabic bread (khubz)', '1 kg bag', 1000, 0.4, 122),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Taboon bread'), 'Taboon bread', '600 g', 600, 0.7, 2),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Shrak bread'), 'Shrak bread', '500 g', 500, 0.55, 81),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Falafel mix'), 'Falafel mix', '400 g', 400, 1, 131),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Tahini'), 'Tahini', '400 g', 400, 1.5, 16),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 'Jordanian extra virgin olive oil', '1 L', 1000, 4.95, 119),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 'Sunflower oil', '1.8 L', 1800, 2.15, 71),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 'Tomatoes', '1 kg', 1000, 0.55, 103),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 'Cucumbers', '1 kg', 1000, 0.5, 154),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Onions'), 'Red onions', '1 kg', 1000, 0.4, 37),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Potatoes'), 'Potatoes', '1 kg', 1000, 0.5, 63),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 'Garlic', '250 g', 250, 0.5, 79),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Eggplant'), 'Eggplant', '1 kg', 1000, 0.6, 92),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Cauliflower'), 'Cauliflower', '1 head', 1200, 0.75, 2),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Zucchini'), 'Zucchini (kousa)', '1 kg', 1000, 0.7, 62),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 'Bell peppers', '1 kg', 1000, 1.15, 33),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Carrots'), 'Carrots', '1 kg', 1000, 0.45, 16),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Green beans'), 'Green beans', '1 kg', 1000, 1.05, 75),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Frozen okra'), 'Frozen baby okra', '400 g', 400, 0.85, 6),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Frozen molokhia'), 'Frozen chopped molokhia', '400 g', 400, 0.95, 131),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Spinach'), 'Fresh spinach', '500 g', 500, 0.65, 115),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Cabbage'), 'White cabbage', '1 head', 1500, 0.6, 110),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Lettuce'), 'Romaine lettuce', '1 head', 1, 0.4, 109),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 'Lemons', '1 kg', 1000, 0.85, 0),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 'Parsley bunch', '1 bunch', 1, 0.15, 1),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Mint'), 'Mint bunch', '1 bunch', 1, 0.15, 2),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Bananas'), 'Bananas', '1 kg', 1000, 0.85, 49),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 'Tomato paste', '400 g', 400, 0.65, 120),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Za''atar'), 'Jordanian za''atar', '250 g', 250, 1.4, 40),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Sumac'), 'Sumac', '100 g', 100, 0.6, 71),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 'Seven spices (baharat)', '100 g', 100, 0.55, 92),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Chicken stock cubes'), 'Chicken stock cubes', '8 cubes', 8, 0.7, 72),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Almonds'), 'Blanched almonds', '200 g', 200, 2, 118),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Pine nuts'), 'Pine nuts', '100 g', 100, 3.35, 149),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Honey'), 'Natural honey', '500 g', 500, 2.9, 94),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Basil'), 'Basil bunch', '1 bunch', 1, 0.35, 40),
((SELECT id FROM supermarkets WHERE name = 'Sameh Mall'), (SELECT id FROM ingredients WHERE name = 'Soy sauce'), 'Soy sauce', '250 ml', 250, 1.1, 122),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Chicken breast'), 'Fresh chicken breast fillet', '1 kg', 1000, 4.55, 100),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Chicken thighs'), 'Fresh chicken thighs', '1 kg', 1000, 3, 121),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Minced beef'), 'Local minced beef', '500 g', 500, 4.15, 0),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Minced chicken'), 'Minced chicken', '500 g', 500, 2.55, 16),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Lamb shoulder'), 'Local lamb shoulder', '1 kg', 1000, 10.55, 91),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Canned tuna'), 'Light tuna in oil', '160 g', 160, 0.95, 143),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Eggs'), 'Fresh eggs tray', '30 pcs', 30, 2.9, 65),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Fresh milk'), 'Full cream fresh milk', '1 L', 1000, 0.95, 4),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Yogurt (laban)'), 'Plain yogurt laban', '1 kg', 1000, 1.05, 66),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Labneh'), 'Labneh', '500 g', 500, 1.6, 16),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Akkawi cheese'), 'Akkawi white cheese', '500 g', 500, 2.5, 127),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Halloumi cheese'), 'Halloumi cheese', '250 g', 250, 2.1, 4),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Butter'), 'Unsalted butter', '200 g', 200, 1.5, 33),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Jameed'), 'Karaki jameed (dried yogurt)', '250 g', 250, 3.05, 21),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Basmati rice'), 'Basmati rice', '1 kg', 1000, 1.65, 41),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 'Egyptian short-grain rice', '1 kg', 1000, 1.05, 93),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Bulgur'), 'Fine bulgur', '1 kg', 1000, 0.8, 113),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Freekeh'), 'Green freekeh', '1 kg', 1000, 2.3, 58),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Red lentils'), 'Split red lentils', '1 kg', 1000, 1.15, 15),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Brown lentils'), 'Whole brown lentils', '1 kg', 1000, 1.2, 106),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Canned chickpeas'), 'Boiled chickpeas can', '400 g', 400, 0.4, 27),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Canned fava beans'), 'Foul medames can', '400 g', 400, 0.4, 110),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Spaghetti'), 'Spaghetti No. 5', '500 g', 500, 0.55, 146),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Vermicelli'), 'Vermicelli (shairieh)', '500 g', 500, 0.45, 38),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Flour'), 'All-purpose flour', '1 kg', 1000, 0.55, 43),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Rolled oats'), 'Rolled oats', '500 g', 500, 1.15, 86),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Arabic bread'), 'Arabic bread (khubz)', '1 kg bag', 1000, 0.4, 87),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Taboon bread'), 'Taboon bread', '600 g', 600, 0.75, 143),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Shrak bread'), 'Shrak bread', '500 g', 500, 0.6, 146),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Falafel mix'), 'Falafel mix', '400 g', 400, 1.1, 68),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Tahini'), 'Tahini', '400 g', 400, 1.55, 35),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Olive oil'), 'Jordanian extra virgin olive oil', '1 L', 1000, 5.3, 104),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 'Sunflower oil', '1.8 L', 1800, 2.35, 134),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Tomatoes'), 'Tomatoes', '1 kg', 1000, 0.6, 0),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Cucumbers'), 'Cucumbers', '1 kg', 1000, 0.55, 108),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Onions'), 'Red onions', '1 kg', 1000, 0.45, 71),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Potatoes'), 'Potatoes', '1 kg', 1000, 0.5, 90),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 'Garlic', '250 g', 250, 0.5, 15),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Eggplant'), 'Eggplant', '1 kg', 1000, 0.6, 69),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Cauliflower'), 'Cauliflower', '1 head', 1200, 0.75, 40),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Zucchini'), 'Zucchini (kousa)', '1 kg', 1000, 0.75, 1),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Bell peppers'), 'Bell peppers', '1 kg', 1000, 1.2, 128),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Carrots'), 'Carrots', '1 kg', 1000, 0.5, 118),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Green beans'), 'Green beans', '1 kg', 1000, 1.1, 141),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Frozen okra'), 'Frozen baby okra', '400 g', 400, 0.9, 19),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Frozen molokhia'), 'Frozen chopped molokhia', '400 g', 400, 0.95, 1),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Spinach'), 'Fresh spinach', '500 g', 500, 0.7, 43),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Cabbage'), 'White cabbage', '1 head', 1500, 0.55, 6),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Mushrooms'), 'White mushrooms', '250 g', 250, 1.05, 129),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Lettuce'), 'Romaine lettuce', '1 head', 1, 0.4, 92),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Lemons'), 'Lemons', '1 kg', 1000, 0.9, 3),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Parsley'), 'Parsley bunch', '1 bunch', 1, 0.15, 86),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Mint'), 'Mint bunch', '1 bunch', 1, 0.15, 85),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Bananas'), 'Bananas', '1 kg', 1000, 0.95, 134),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Tomato paste'), 'Tomato paste', '400 g', 400, 0.65, 6),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Za''atar'), 'Jordanian za''atar', '250 g', 250, 1.5, 16),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Sumac'), 'Sumac', '100 g', 100, 0.6, 0),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Seven spices'), 'Seven spices (baharat)', '100 g', 100, 0.6, 101),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Chicken stock cubes'), 'Chicken stock cubes', '8 cubes', 8, 0.7, 20),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Almonds'), 'Blanched almonds', '200 g', 200, 2.2, 76),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Pine nuts'), 'Pine nuts', '100 g', 100, 3.35, 104),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Honey'), 'Natural honey', '500 g', 500, 2.8, 107),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Basil'), 'Basil bunch', '1 bunch', 1, 0.35, 144),
((SELECT id FROM supermarkets WHERE name = 'Al-Salam Market'), (SELECT id FROM ingredients WHERE name = 'Soy sauce'), 'Soy sauce', '250 ml', 250, 1.1, 49);

INSERT INTO kitchen_items (user_id, ingredient_id, quantity) VALUES
((SELECT id FROM users WHERE email = 'shopper@mealplan.local'), (SELECT id FROM ingredients WHERE name = 'Egyptian rice'), 1500),
((SELECT id FROM users WHERE email = 'shopper@mealplan.local'), (SELECT id FROM ingredients WHERE name = 'Red lentils'), 400),
((SELECT id FROM users WHERE email = 'shopper@mealplan.local'), (SELECT id FROM ingredients WHERE name = 'Sunflower oil'), 900),
((SELECT id FROM users WHERE email = 'shopper@mealplan.local'), (SELECT id FROM ingredients WHERE name = 'Onions'), 500),
((SELECT id FROM users WHERE email = 'shopper@mealplan.local'), (SELECT id FROM ingredients WHERE name = 'Garlic'), 100);

WITH new_plan AS (
  INSERT INTO meal_plans (user_id, name, budget, people, source, supermarket_id, answers, substitutions, kitchen, kitchen_used, kitchen_saving, shopping_total, created_at)
  VALUES (2, 'Family week', 45, 4, 'planner', 1, '{"days":7,"diet":"none","budget":45,"people":4,"use_ai":false,"cuisines":["Jordanian","Levantine"],"disliked":[],"allergies":["nuts"],"leftovers":true,"use_kitchen":false,"meals_per_day":2,"supermarket_id":1,"max_prep_minutes":90}', '[[32,33],[1,2],[15,16],[18,17]]', '[]', '[]', 0, 44.7, LOCALTIMESTAMP - INTERVAL '6 weeks')
  RETURNING id
), new_meals AS (
  INSERT INTO plan_meals (plan_id, recipe_id, day_of_week, slot, servings, cost, is_leftover)
  SELECT new_plan.id, m.* FROM new_plan, (VALUES (31, 'Monday', 'lunch', 4, 3.58, false), (34, 'Monday', 'dinner', 8, 3.87, false), (34, 'Tuesday', 'lunch', 4, 0, true), (40, 'Tuesday', 'dinner', 8, 4.29, false), (40, 'Wednesday', 'lunch', 4, 0, true), (33, 'Wednesday', 'dinner', 8, 3.78, false), (33, 'Thursday', 'lunch', 4, 0, true), (3, 'Thursday', 'dinner', 8, 4.03, false), (3, 'Friday', 'lunch', 4, 0, true), (32, 'Friday', 'dinner', 8, 6.13, false), (32, 'Saturday', 'lunch', 4, 0, true), (25, 'Saturday', 'dinner', 8, 4.63, false), (25, 'Sunday', 'lunch', 4, 0, true), (22, 'Sunday', 'dinner', 4, 3.79, false)) AS m
)
INSERT INTO shopping_items (plan_id, ingredient_id, product_id, product_name, category, pack_label, packs, unit_price, line_cost)
SELECT new_plan.id, i.* FROM new_plan, (VALUES (9, 9, 'Plain yogurt laban', 'Dairy & eggs', '1 kg', 4, 1.15, 4.6), (13, 13, 'Unsalted butter', 'Dairy & eggs', '200 g', 1, 1.55, 1.55), (25, 25, 'All-purpose flour', 'Grains & bread', '1 kg', 1, 0.55, 0.55), (27, 27, 'Arabic bread (khubz)', 'Grains & bread', '1 kg bag', 1, 0.4, 0.4), (16, 16, 'Egyptian short-grain rice', 'Grains & bread', '1 kg', 3, 1.05, 3.15), (17, 17, 'Fine bulgur', 'Grains & bread', '1 kg', 1, 0.9, 0.9), (2, 2, 'Fresh chicken thighs', 'Meat & poultry', '1 kg', 3, 3.15, 9.45), (21, 21, 'Boiled chickpeas can', 'Pantry', '400 g', 2, 0.45, 0.9), (59, 59, 'Chicken stock cubes', 'Pantry', '8 cubes', 1, 0.75, 0.75), (30, 30, 'Falafel mix', 'Pantry', '400 g', 2, 1.05, 2.1), (33, 33, 'Sunflower oil', 'Pantry', '1.8 L', 1, 2.45, 2.45), (31, 31, 'Tahini', 'Pantry', '400 g', 1, 1.6, 1.6), (20, 20, 'Whole brown lentils', 'Pantry', '1 kg', 1, 1.25, 1.25), (58, 58, 'Seven spices (baharat)', 'Spices', '100 g', 1, 0.6, 0.6), (57, 57, 'Sumac', 'Spices', '100 g', 1, 0.7, 0.7), (42, 42, 'Bell peppers', 'Vegetables & fruit', '1 kg', 1, 1.15, 1.15), (43, 43, 'Carrots', 'Vegetables & fruit', '1 kg', 1, 0.5, 0.5), (35, 35, 'Cucumbers', 'Vegetables & fruit', '1 kg', 2, 0.55, 1.1), (39, 39, 'Eggplant', 'Vegetables & fruit', '1 kg', 2, 0.6, 1.2), (47, 47, 'Fresh spinach', 'Vegetables & fruit', '500 g', 3, 0.65, 1.95), (38, 38, 'Garlic', 'Vegetables & fruit', '250 g', 1, 0.55, 0.55), (51, 51, 'Lemons', 'Vegetables & fruit', '1 kg', 1, 0.9, 0.9), (53, 53, 'Mint bunch', 'Vegetables & fruit', '1 bunch', 3, 0.15, 0.45), (52, 52, 'Parsley bunch', 'Vegetables & fruit', '1 bunch', 7, 0.15, 1.05), (36, 36, 'Red onions', 'Vegetables & fruit', '1 kg', 3, 0.45, 1.35), (50, 50, 'Romaine lettuce', 'Vegetables & fruit', '1 head', 1, 0.4, 0.4), (34, 34, 'Tomatoes', 'Vegetables & fruit', '1 kg', 4, 0.6, 2.4), (41, 41, 'Zucchini (kousa)', 'Vegetables & fruit', '1 kg', 1, 0.75, 0.75)) AS i;

WITH new_plan AS (
  INSERT INTO meal_plans (user_id, name, budget, people, source, supermarket_id, answers, substitutions, kitchen, kitchen_used, kitchen_saving, shopping_total, created_at)
  VALUES (2, 'Quick dinners', 30, 4, 'planner', 4, '{"days":7,"diet":"none","budget":30,"people":4,"use_ai":false,"cuisines":["Jordanian","Levantine"],"disliked":[],"allergies":["nuts"],"leftovers":true,"use_kitchen":false,"meals_per_day":1,"supermarket_id":4,"max_prep_minutes":45}', '[[12,11]]', '[]', '[]', 0, 26.65, LOCALTIMESTAMP - INTERVAL '4 weeks')
  RETURNING id
), new_meals AS (
  INSERT INTO plan_meals (plan_id, recipe_id, day_of_week, slot, servings, cost, is_leftover)
  SELECT new_plan.id, m.* FROM new_plan, (VALUES (27, 'Monday', 'dinner', 4, 3.7, false), (40, 'Tuesday', 'dinner', 4, 2.3, false), (3, 'Wednesday', 'dinner', 4, 2.13, false), (36, 'Thursday', 'dinner', 4, 2.1, false), (13, 'Friday', 'dinner', 4, 1.69, false), (40, 'Saturday', 'dinner', 4, 2.3, false), (36, 'Sunday', 'dinner', 4, 2.1, false)) AS m
)
INSERT INTO shopping_items (plan_id, ingredient_id, product_id, product_name, category, pack_label, packs, unit_price, line_cost)
SELECT new_plan.id, i.* FROM new_plan, (VALUES (9, 198, 'Plain yogurt laban', 'Dairy & eggs', '1 kg', 2, 1, 2), (13, 201, 'Unsalted butter', 'Dairy & eggs', '200 g', 1, 1.4, 1.4), (15, 203, 'Basmati rice', 'Grains & bread', '1 kg', 1, 1.65, 1.65), (16, 204, 'Egyptian short-grain rice', 'Grains & bread', '1 kg', 2, 0.95, 1.9), (23, 211, 'Spaghetti No. 5', 'Grains & bread', '500 g', 2, 0.55, 1.1), (21, 209, 'Boiled chickpeas can', 'Pantry', '400 g', 4, 0.4, 1.6), (32, 220, 'Jordanian extra virgin olive oil', 'Pantry', '1 L', 1, 4.95, 4.95), (6, 195, 'Light tuna in oil', 'Pantry', '160 g', 3, 0.85, 2.55), (55, 242, 'Tomato paste', 'Pantry', '400 g', 1, 0.65, 0.65), (20, 208, 'Whole brown lentils', 'Pantry', '1 kg', 1, 1.2, 1.2), (58, 245, 'Seven spices (baharat)', 'Spices', '100 g', 1, 0.55, 0.55), (63, 250, 'Basil bunch', 'Vegetables & fruit', '1 bunch', 1, 0.35, 0.35), (42, 230, 'Bell peppers', 'Vegetables & fruit', '1 kg', 1, 1.15, 1.15), (43, 231, 'Carrots', 'Vegetables & fruit', '1 kg', 1, 0.45, 0.45), (35, 223, 'Cucumbers', 'Vegetables & fruit', '1 kg', 1, 0.5, 0.5), (38, 226, 'Garlic', 'Vegetables & fruit', '250 g', 1, 0.5, 0.5), (37, 225, 'Potatoes', 'Vegetables & fruit', '1 kg', 2, 0.5, 1), (36, 224, 'Red onions', 'Vegetables & fruit', '1 kg', 2, 0.4, 0.8), (34, 222, 'Tomatoes', 'Vegetables & fruit', '1 kg', 3, 0.55, 1.65), (41, 229, 'Zucchini (kousa)', 'Vegetables & fruit', '1 kg', 1, 0.7, 0.7)) AS i;

WITH new_plan AS (
  INSERT INTO meal_plans (user_id, name, budget, people, source, supermarket_id, answers, substitutions, kitchen, kitchen_used, kitchen_saving, shopping_total, created_at)
  VALUES (2, 'Week with guests', 70, 6, 'planner', 2, '{"days":7,"diet":"none","budget":70,"people":6,"use_ai":false,"cuisines":["Jordanian","Levantine"],"disliked":[],"allergies":["nuts"],"leftovers":true,"use_kitchen":false,"meals_per_day":2,"supermarket_id":2,"max_prep_minutes":90}', '[[5,2],[32,33],[1,2],[3,4],[18,17]]', '[]', '[]', 0, 61.6, LOCALTIMESTAMP - INTERVAL '2 weeks')
  RETURNING id
), new_meals AS (
  INSERT INTO plan_meals (plan_id, recipe_id, day_of_week, slot, servings, cost, is_leftover)
  SELECT new_plan.id, m.* FROM new_plan, (VALUES (28, 'Monday', 'lunch', 6, 5.67, false), (8, 'Monday', 'dinner', 12, 5.45, false), (8, 'Tuesday', 'lunch', 6, 0, true), (33, 'Tuesday', 'dinner', 12, 6.15, false), (33, 'Wednesday', 'lunch', 6, 0, true), (35, 'Wednesday', 'dinner', 12, 6.07, false), (35, 'Thursday', 'lunch', 6, 0, true), (4, 'Thursday', 'dinner', 12, 7.44, false), (4, 'Friday', 'lunch', 6, 0, true), (7, 'Friday', 'dinner', 12, 3.42, false), (7, 'Saturday', 'lunch', 6, 0, true), (25, 'Saturday', 'dinner', 12, 7.58, false), (25, 'Sunday', 'lunch', 6, 0, true), (29, 'Sunday', 'dinner', 6, 6.6, false)) AS m
)
INSERT INTO shopping_items (plan_id, ingredient_id, product_id, product_name, category, pack_label, packs, unit_price, line_cost)
SELECT new_plan.id, i.* FROM new_plan, (VALUES (7, 71, 'Fresh eggs tray', 'Dairy & eggs', '30 pcs', 1, 3.4, 3.4), (13, 77, 'Unsalted butter', 'Dairy & eggs', '200 g', 1, 1.65, 1.65), (45, 107, 'Frozen baby okra', 'Frozen', '400 g', 3, 1, 3), (27, 90, 'Arabic bread (khubz)', 'Grains & bread', '1 kg bag', 4, 0.45, 1.8), (16, 79, 'Egyptian short-grain rice', 'Grains & bread', '1 kg', 3, 1.1, 3.3), (17, 80, 'Fine bulgur', 'Grains & bread', '1 kg', 1, 0.9, 0.9), (24, 87, 'Vermicelli (shairieh)', 'Grains & bread', '500 g', 1, 0.55, 0.55), (2, 66, 'Fresh chicken thighs', 'Meat & poultry', '1 kg', 3, 3.5, 10.5), (4, 68, 'Minced chicken', 'Meat & poultry', '500 g', 1, 2.85, 2.85), (21, 84, 'Boiled chickpeas can', 'Pantry', '400 g', 3, 0.5, 1.5), (59, 121, 'Chicken stock cubes', 'Pantry', '8 cubes', 1, 0.8, 0.8), (30, 92, 'Falafel mix', 'Pantry', '400 g', 3, 1.2, 3.6), (19, 82, 'Split red lentils', 'Pantry', '1 kg', 2, 1.25, 2.5), (33, 95, 'Sunflower oil', 'Pantry', '1.8 L', 1, 2.7, 2.7), (31, 93, 'Tahini', 'Pantry', '400 g', 1, 1.75, 1.75), (55, 117, 'Tomato paste', 'Pantry', '400 g', 1, 0.75, 0.75), (58, 120, 'Seven spices (baharat)', 'Spices', '100 g', 1, 0.65, 0.65), (57, 119, 'Sumac', 'Spices', '100 g', 1, 0.7, 0.7), (42, 104, 'Bell peppers', 'Vegetables & fruit', '1 kg', 1, 1.25, 1.25), (43, 105, 'Carrots', 'Vegetables & fruit', '1 kg', 1, 0.55, 0.55), (35, 97, 'Cucumbers', 'Vegetables & fruit', '1 kg', 3, 0.6, 1.8), (39, 101, 'Eggplant', 'Vegetables & fruit', '1 kg', 3, 0.65, 1.95), (38, 100, 'Garlic', 'Vegetables & fruit', '250 g', 1, 0.6, 0.6), (44, 106, 'Green beans', 'Vegetables & fruit', '1 kg', 2, 1.2, 2.4), (51, 113, 'Lemons', 'Vegetables & fruit', '1 kg', 1, 1, 1), (53, 115, 'Mint bunch', 'Vegetables & fruit', '1 bunch', 3, 0.15, 0.45), (52, 114, 'Parsley bunch', 'Vegetables & fruit', '1 bunch', 3, 0.15, 0.45), (37, 99, 'Potatoes', 'Vegetables & fruit', '1 kg', 3, 0.55, 1.65), (36, 98, 'Red onions', 'Vegetables & fruit', '1 kg', 3, 0.5, 1.5), (50, 112, 'Romaine lettuce', 'Vegetables & fruit', '1 head', 3, 0.4, 1.2), (34, 96, 'Tomatoes', 'Vegetables & fruit', '1 kg', 6, 0.65, 3.9)) AS i;

WITH new_plan AS (
  INSERT INTO meal_plans (user_id, name, budget, people, source, supermarket_id, answers, substitutions, kitchen, kitchen_used, kitchen_saving, shopping_total, created_at)
  VALUES (2, 'Low budget week', 35, 4, 'planner', 1, '{"days":7,"diet":"none","budget":35,"people":4,"use_ai":false,"cuisines":["Jordanian","Levantine"],"disliked":[],"allergies":["nuts"],"leftovers":true,"use_kitchen":true,"meals_per_day":2,"supermarket_id":1,"max_prep_minutes":90}', '[[32,33],[1,2],[15,16]]', '[{"quantity":1500,"ingredientId":16},{"quantity":400,"ingredientId":19},{"quantity":900,"ingredientId":33},{"quantity":500,"ingredientId":36},{"quantity":100,"ingredientId":38}]', '[{"name":"Garlic","unit":"g","quantity":100,"ingredientId":38},{"name":"Sunflower oil","unit":"ml","quantity":660,"ingredientId":33},{"name":"Red lentils","unit":"g","quantity":400,"ingredientId":19},{"name":"Onions","unit":"g","quantity":500,"ingredientId":36},{"name":"Egyptian rice","unit":"g","quantity":1500,"ingredientId":16}]', 4.05, 34.8, LOCALTIMESTAMP - INTERVAL '1 weeks')
  RETURNING id
), new_meals AS (
  INSERT INTO plan_meals (plan_id, recipe_id, day_of_week, slot, servings, cost, is_leftover)
  SELECT new_plan.id, m.* FROM new_plan, (VALUES (6, 'Monday', 'lunch', 4, 2.93, false), (7, 'Monday', 'dinner', 8, 1.42, false), (7, 'Tuesday', 'lunch', 4, 0, true), (36, 'Tuesday', 'dinner', 8, 3.17, false), (36, 'Wednesday', 'lunch', 4, 0, true), (35, 'Wednesday', 'dinner', 8, 3.55, false), (35, 'Thursday', 'lunch', 4, 0, true), (34, 'Thursday', 'dinner', 8, 3.6, false), (34, 'Friday', 'lunch', 4, 0, true), (40, 'Friday', 'dinner', 8, 3.55, false), (40, 'Saturday', 'lunch', 4, 0, true), (33, 'Saturday', 'dinner', 8, 3.56, false), (33, 'Sunday', 'lunch', 4, 0, true), (22, 'Sunday', 'dinner', 4, 3.7, false)) AS m
)
INSERT INTO shopping_items (plan_id, ingredient_id, product_id, product_name, category, pack_label, packs, unit_price, line_cost)
SELECT new_plan.id, i.* FROM new_plan, (VALUES (7, 7, 'Fresh eggs tray', 'Dairy & eggs', '30 pcs', 1, 3.15, 3.15), (9, 9, 'Plain yogurt laban', 'Dairy & eggs', '1 kg', 3, 1.15, 3.45), (13, 13, 'Unsalted butter', 'Dairy & eggs', '200 g', 1, 1.55, 1.55), (25, 25, 'All-purpose flour', 'Grains & bread', '1 kg', 1, 0.55, 0.55), (27, 27, 'Arabic bread (khubz)', 'Grains & bread', '1 kg bag', 2, 0.4, 0.8), (16, 16, 'Egyptian short-grain rice', 'Grains & bread', '1 kg', 2, 1.05, 2.1), (2, 2, 'Fresh chicken thighs', 'Meat & poultry', '1 kg', 2, 3.15, 6.3), (21, 21, 'Boiled chickpeas can', 'Pantry', '400 g', 6, 0.45, 2.7), (19, 19, 'Split red lentils', 'Pantry', '1 kg', 1, 1.2, 1.2), (58, 58, 'Seven spices (baharat)', 'Spices', '100 g', 1, 0.6, 0.6), (57, 57, 'Sumac', 'Spices', '100 g', 1, 0.7, 0.7), (42, 42, 'Bell peppers', 'Vegetables & fruit', '1 kg', 1, 1.15, 1.15), (43, 43, 'Carrots', 'Vegetables & fruit', '1 kg', 1, 0.5, 0.5), (35, 35, 'Cucumbers', 'Vegetables & fruit', '1 kg', 1, 0.55, 0.55), (39, 39, 'Eggplant', 'Vegetables & fruit', '1 kg', 2, 0.6, 1.2), (47, 47, 'Fresh spinach', 'Vegetables & fruit', '500 g', 3, 0.65, 1.95), (51, 51, 'Lemons', 'Vegetables & fruit', '1 kg', 1, 0.9, 0.9), (37, 37, 'Potatoes', 'Vegetables & fruit', '1 kg', 4, 0.5, 2), (36, 36, 'Red onions', 'Vegetables & fruit', '1 kg', 2, 0.45, 0.9), (34, 34, 'Tomatoes', 'Vegetables & fruit', '1 kg', 3, 0.6, 1.8), (41, 41, 'Zucchini (kousa)', 'Vegetables & fruit', '1 kg', 1, 0.75, 0.75)) AS i;

WITH new_plan AS (
  INSERT INTO meal_plans (user_id, name, budget, people, source, supermarket_id, answers, substitutions, kitchen, kitchen_used, kitchen_saving, shopping_total, created_at)
  VALUES (2, 'This week', 50, 4, 'planner', 1, '{"days":7,"diet":"none","budget":50,"people":4,"use_ai":false,"cuisines":["Jordanian","Levantine"],"disliked":[],"allergies":["nuts"],"leftovers":true,"use_kitchen":false,"meals_per_day":3,"supermarket_id":1,"max_prep_minutes":90}', '[[32,33],[3,4],[15,16]]', '[]', '[]', 0, 45, LOCALTIMESTAMP - INTERVAL '0 weeks')
  RETURNING id
), new_meals AS (
  INSERT INTO plan_meals (plan_id, recipe_id, day_of_week, slot, servings, cost, is_leftover)
  SELECT new_plan.id, m.* FROM new_plan, (VALUES (21, 'Monday', 'breakfast', 4, 2.54, false), (34, 'Monday', 'lunch', 4, 1.94, false), (7, 'Monday', 'dinner', 8, 2.12, false), (5, 'Tuesday', 'breakfast', 4, 1.84, false), (7, 'Tuesday', 'lunch', 4, 0, true), (35, 'Tuesday', 'dinner', 8, 3.71, false), (16, 'Wednesday', 'breakfast', 4, 1.33, false), (35, 'Wednesday', 'lunch', 4, 0, true), (13, 'Wednesday', 'dinner', 8, 3.2, false), (12, 'Thursday', 'breakfast', 4, 1.82, false), (13, 'Thursday', 'lunch', 4, 0, true), (8, 'Thursday', 'dinner', 8, 3.46, false), (17, 'Friday', 'breakfast', 4, 1.81, false), (8, 'Friday', 'lunch', 4, 0, true), (33, 'Friday', 'dinner', 8, 3.78, false), (20, 'Saturday', 'breakfast', 4, 1.13, false), (33, 'Saturday', 'lunch', 4, 0, true), (40, 'Saturday', 'dinner', 8, 4.29, false), (20, 'Sunday', 'breakfast', 4, 1.13, false), (40, 'Sunday', 'lunch', 4, 0, true), (34, 'Sunday', 'dinner', 4, 1.94, false)) AS m
)
INSERT INTO shopping_items (plan_id, ingredient_id, product_id, product_name, category, pack_label, packs, unit_price, line_cost)
SELECT new_plan.id, i.* FROM new_plan, (VALUES (7, 7, 'Fresh eggs tray', 'Dairy & eggs', '30 pcs', 1, 3.15, 3.15), (12, 12, 'Halloumi cheese', 'Dairy & eggs', '250 g', 1, 2.05, 2.05), (10, 10, 'Labneh', 'Dairy & eggs', '500 g', 1, 1.65, 1.65), (9, 9, 'Plain yogurt laban', 'Dairy & eggs', '1 kg', 2, 1.15, 2.3), (13, 13, 'Unsalted butter', 'Dairy & eggs', '200 g', 1, 1.55, 1.55), (25, 25, 'All-purpose flour', 'Grains & bread', '1 kg', 2, 0.55, 1.1), (27, 27, 'Arabic bread (khubz)', 'Grains & bread', '1 kg bag', 4, 0.4, 1.6), (16, 16, 'Egyptian short-grain rice', 'Grains & bread', '1 kg', 2, 1.05, 2.1), (23, 23, 'Spaghetti No. 5', 'Grains & bread', '500 g', 2, 0.55, 1.1), (21, 21, 'Boiled chickpeas can', 'Pantry', '400 g', 4, 0.45, 1.8), (22, 22, 'Foul medames can', 'Pantry', '400 g', 2, 0.45, 0.9), (19, 19, 'Split red lentils', 'Pantry', '1 kg', 1, 1.2, 1.2), (33, 33, 'Sunflower oil', 'Pantry', '1.8 L', 1, 2.45, 2.45), (31, 31, 'Tahini', 'Pantry', '400 g', 1, 1.6, 1.6), (55, 55, 'Tomato paste', 'Pantry', '400 g', 1, 0.7, 0.7), (56, 56, 'Jordanian za''atar', 'Spices', '250 g', 1, 1.45, 1.45), (58, 58, 'Seven spices (baharat)', 'Spices', '100 g', 1, 0.6, 0.6), (57, 57, 'Sumac', 'Spices', '100 g', 1, 0.7, 0.7), (63, 63, 'Basil bunch', 'Vegetables & fruit', '1 bunch', 2, 0.35, 0.7), (42, 42, 'Bell peppers', 'Vegetables & fruit', '1 kg', 1, 1.15, 1.15), (43, 43, 'Carrots', 'Vegetables & fruit', '1 kg', 1, 0.5, 0.5), (35, 35, 'Cucumbers', 'Vegetables & fruit', '1 kg', 3, 0.55, 1.65), (39, 39, 'Eggplant', 'Vegetables & fruit', '1 kg', 2, 0.6, 1.2), (47, 47, 'Fresh spinach', 'Vegetables & fruit', '500 g', 3, 0.65, 1.95), (38, 38, 'Garlic', 'Vegetables & fruit', '250 g', 1, 0.55, 0.55), (51, 51, 'Lemons', 'Vegetables & fruit', '1 kg', 1, 0.9, 0.9), (53, 53, 'Mint bunch', 'Vegetables & fruit', '1 bunch', 2, 0.15, 0.3), (52, 52, 'Parsley bunch', 'Vegetables & fruit', '1 bunch', 3, 0.15, 0.45), (37, 37, 'Potatoes', 'Vegetables & fruit', '1 kg', 2, 0.5, 1), (36, 36, 'Red onions', 'Vegetables & fruit', '1 kg', 2, 0.45, 0.9), (50, 50, 'Romaine lettuce', 'Vegetables & fruit', '1 head', 2, 0.4, 0.8), (34, 34, 'Tomatoes', 'Vegetables & fruit', '1 kg', 7, 0.6, 4.2), (41, 41, 'Zucchini (kousa)', 'Vegetables & fruit', '1 kg', 1, 0.75, 0.75)) AS i;
