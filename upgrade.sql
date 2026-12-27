BEGIN;

-- Adds the version 2.1 features to a database that was made with an older schema.sql.
-- Nothing is deleted. Everything runs in one transaction, so a failed upgrade changes nothing.

ALTER TABLE users
  ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  ADD COLUMN phone VARCHAR(30),
  ADD COLUMN city VARCHAR(60);

ALTER TABLE supermarkets
  DROP CONSTRAINT supermarkets_status_check,
  ADD CONSTRAINT supermarkets_status_check CHECK (status IN ('pending', 'active', 'suspended', 'rejected')),
  ADD COLUMN address VARCHAR(200),
  ADD COLUMN phone VARCHAR(30),
  ADD COLUMN opening_hours VARCHAR(100),
  ADD COLUMN description VARCHAR(500);

ALTER TABLE ingredients
  ADD COLUMN protein VARCHAR(10) CHECK (protein IN ('chicken', 'beef', 'lamb', 'fish', 'eggs')),
  ADD COLUMN halal BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN kcal NUMERIC(8,4) NOT NULL DEFAULT 0,
  ADD COLUMN protein_g NUMERIC(8,4) NOT NULL DEFAULT 0,
  ADD COLUMN carbs_g NUMERIC(8,4) NOT NULL DEFAULT 0;

ALTER TABLE products
  ADD COLUMN description VARCHAR(500),
  ADD COLUMN extra_allergens TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE recipes
  ADD COLUMN equipment TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN source VARCHAR(10) NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'themealdb')),
  ADD COLUMN status VARCHAR(10) NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN submitted_by INTEGER REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE meal_plans
  ADD COLUMN several_supermarkets BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN share_token VARCHAR(64) UNIQUE;

ALTER TABLE plan_meals
  ADD COLUMN week INTEGER NOT NULL DEFAULT 1 CHECK (week BETWEEN 1 AND 4),
  DROP CONSTRAINT plan_meals_plan_id_day_of_week_slot_key,
  ADD UNIQUE (plan_id, week, day_of_week, slot);

ALTER TABLE shopping_items ADD COLUMN supermarket_id INTEGER REFERENCES supermarkets(id) ON DELETE SET NULL;
UPDATE shopping_items s SET supermarket_id = mp.supermarket_id FROM meal_plans mp WHERE mp.id = s.plan_id;

CREATE TABLE product_photos (
  product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  content_type VARCHAR(20) NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  data BYTEA NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE saved_recipes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, recipe_id)
);

CREATE TABLE activity (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  message VARCHAR(300) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  ai_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ai_plans_per_user INTEGER NOT NULL DEFAULT 5 CHECK (ai_plans_per_user BETWEEN 1 AND 100),
  ai_plans_per_day INTEGER NOT NULL DEFAULT 50 CHECK (ai_plans_per_day BETWEEN 1 AND 10000),
  low_stock_level INTEGER NOT NULL DEFAULT 10 CHECK (low_stock_level BETWEEN 1 AND 1000),
  approve_supermarkets BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO app_settings DEFAULT VALUES;

CREATE INDEX idx_shopping_items_supermarket ON shopping_items (supermarket_id);

CREATE INDEX idx_activity_created ON activity (created_at);

UPDATE ingredients SET protein = d.protein, kcal = d.kcal, protein_g = d.protein_g, carbs_g = d.carbs_g FROM (VALUES
('Chicken breast', 'chicken', 1.2, 0.225, 0),
('Chicken thighs', 'chicken', 1.8, 0.17, 0),
('Minced beef', 'beef', 2.3, 0.18, 0),
('Minced chicken', 'chicken', 1.45, 0.18, 0),
('Lamb shoulder', 'lamb', 2.3, 0.17, 0),
('Canned tuna', 'fish', 1.9, 0.26, 0),
('Eggs', 'eggs', 72, 6.3, 0.4),
('Fresh milk', NULL, 0.62, 0.032, 0.048),
('Yogurt (laban)', NULL, 0.61, 0.035, 0.047),
('Labneh', NULL, 1.55, 0.08, 0.05),
('Akkawi cheese', NULL, 2.7, 0.18, 0.02),
('Halloumi cheese', NULL, 3.2, 0.22, 0.02),
('Butter', NULL, 7.17, 0.009000000000000001, 0.001),
('Jameed', NULL, 3.2, 0.45, 0.15),
('Basmati rice', NULL, 3.55, 0.08, 0.78),
('Egyptian rice', NULL, 3.58, 0.065, 0.79),
('Bulgur', NULL, 3.42, 0.12, 0.76),
('Freekeh', NULL, 3.5, 0.13, 0.7),
('Red lentils', NULL, 3.58, 0.24, 0.63),
('Brown lentils', NULL, 3.52, 0.25, 0.63),
('Canned chickpeas', NULL, 1.2, 0.06, 0.16),
('Canned fava beans', NULL, 0.9, 0.06, 0.13),
('Spaghetti', NULL, 3.58, 0.13, 0.72),
('Vermicelli', NULL, 3.58, 0.12, 0.73),
('Flour', NULL, 3.64, 0.1, 0.76),
('Rolled oats', NULL, 3.8, 0.13, 0.67),
('Arabic bread', NULL, 2.75, 0.09, 0.56),
('Taboon bread', NULL, 2.65, 0.09, 0.54),
('Shrak bread', NULL, 2.8, 0.09, 0.58),
('Falafel mix', NULL, 3.4, 0.18, 0.5),
('Tahini', NULL, 5.95, 0.17, 0.21),
('Olive oil', NULL, 8.1, 0, 0),
('Sunflower oil', NULL, 8.1, 0, 0),
('Tomatoes', NULL, 0.18, 0.009000000000000001, 0.039),
('Cucumbers', NULL, 0.15, 0.006999999999999999, 0.036000000000000004),
('Onions', NULL, 0.4, 0.011000000000000001, 0.09300000000000001),
('Potatoes', NULL, 0.77, 0.02, 0.17),
('Garlic', NULL, 1.49, 0.064, 0.33),
('Eggplant', NULL, 0.25, 0.01, 0.059000000000000004),
('Cauliflower', NULL, 0.25, 0.019, 0.05),
('Zucchini', NULL, 0.17, 0.012, 0.031),
('Bell peppers', NULL, 0.28, 0.01, 0.06),
('Carrots', NULL, 0.41, 0.009000000000000001, 0.096),
('Green beans', NULL, 0.31, 0.018000000000000002, 0.07),
('Frozen okra', NULL, 0.33, 0.019, 0.075),
('Frozen molokhia', NULL, 0.34, 0.046, 0.057999999999999996),
('Spinach', NULL, 0.23, 0.028999999999999998, 0.036000000000000004),
('Cabbage', NULL, 0.25, 0.013000000000000001, 0.057999999999999996),
('Mushrooms', NULL, 0.22, 0.031, 0.033),
('Lettuce', NULL, 50, 4, 9),
('Lemons', NULL, 0.29, 0.011000000000000001, 0.09),
('Parsley', NULL, 20, 1.6, 3.5),
('Mint', NULL, 15, 1, 2.6),
('Bananas', NULL, 0.89, 0.011000000000000001, 0.23),
('Tomato paste', NULL, 0.82, 0.043, 0.19),
('Za''atar', NULL, 3.2, 0.12, 0.35),
('Sumac', NULL, 2.4, 0.05, 0.6),
('Seven spices', NULL, 3, 0.11, 0.55),
('Chicken stock cubes', NULL, 20, 1, 2),
('Almonds', NULL, 5.8, 0.21, 0.22),
('Pine nuts', NULL, 6.73, 0.14, 0.13),
('Honey', NULL, 3.04, 0.003, 0.82),
('Basil', NULL, 7, 0.9, 0.8),
('Soy sauce', NULL, 0.53, 0.08, 0.05)
) AS d(name, protein, kcal, protein_g, carbs_g) WHERE ingredients.name = d.name;

UPDATE recipes SET equipment = array_append(equipment, 'stove') WHERE title IN ('Mansaf', 'Maqluba', 'Mujadara', 'Falafel Plate', 'Chicken Shawarma Wrap', 'Lentil Soup', 'Shish Tawook', 'Shakshuka', 'Pasta Marinara', 'Grilled Chicken and Rice', 'Vegetable Stir Fry', 'Foul medames', 'Oats with banana & honey', 'Cheese & vegetable omelette', 'Grilled halloumi plate', 'Chicken shawarma bowls', 'Kousa mahshi', 'Freekeh soup with chicken', 'Chicken kabsa', 'Tuna tomato pasta', 'Fasolia with rice', 'Bamia with rice', 'Molokhia with chicken', 'Fattoush with grilled chicken', 'Tabbouleh & falafel plate', 'Mnazaleh with rice', 'Batata w bayd', 'Chickpea & potato stew', 'Chicken & mushroom pasta', 'Malfouf (cabbage rolls)', 'Vegetable rice with laban');

UPDATE recipes SET equipment = array_append(equipment, 'oven') WHERE title IN ('Falafel Plate', 'Shish Tawook', 'Kofta Bil Tahini', 'Musakhan', 'Manakish za''atar', 'Kofta bil saniyeh', 'Fattoush with grilled chicken', 'Tabbouleh & falafel plate', 'Spinach fatayer', 'Sheikh al-mahshi');

UPDATE recipes SET equipment = array_append(equipment, 'microwave') WHERE title IN ('Foul medames', 'Oats with banana & honey');

UPDATE recipes SET equipment = array_append(equipment, 'air_fryer') WHERE title IN ('Falafel Plate', 'Chicken Shawarma Wrap', 'Grilled halloumi plate', 'Fattoush with grilled chicken', 'Tabbouleh & falafel plate');

COMMIT;
