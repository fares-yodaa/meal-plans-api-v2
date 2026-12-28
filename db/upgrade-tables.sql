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
