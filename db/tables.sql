CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'shopper' CHECK (role IN ('shopper', 'supermarket', 'admin')),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  phone VARCHAR(30),
  city VARCHAR(60),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE supermarkets (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  name VARCHAR(80) NOT NULL,
  branch VARCHAR(80) NOT NULL,
  city VARCHAR(60) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended', 'rejected')),
  address VARCHAR(200),
  phone VARCHAR(30),
  opening_hours VARCHAR(100),
  description VARCHAR(500),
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
  protein VARCHAR(10) CHECK (protein IN ('chicken', 'beef', 'lamb', 'fish', 'eggs')),
  halal BOOLEAN NOT NULL DEFAULT TRUE,
  kcal NUMERIC(8,4) NOT NULL DEFAULT 0,
  protein_g NUMERIC(8,4) NOT NULL DEFAULT 0,
  carbs_g NUMERIC(8,4) NOT NULL DEFAULT 0,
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
  description VARCHAR(500),
  extra_allergens TEXT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (supermarket_id, name)
);

CREATE TABLE product_photos (
  product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
  content_type VARCHAR(20) NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
  data BYTEA NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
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
  equipment TEXT[] NOT NULL DEFAULT '{}',
  source VARCHAR(10) NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'themealdb')),
  status VARCHAR(10) NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE recipe_ingredients (
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  ingredient_id INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  quantity NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
  PRIMARY KEY (recipe_id, ingredient_id)
);

CREATE TABLE saved_recipes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, recipe_id)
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
  several_supermarkets BOOLEAN NOT NULL DEFAULT FALSE,
  answers JSONB,
  substitutions JSONB NOT NULL DEFAULT '[]',
  kitchen JSONB NOT NULL DEFAULT '[]',
  kitchen_used JSONB NOT NULL DEFAULT '[]',
  kitchen_saving NUMERIC(10,2) NOT NULL DEFAULT 0,
  kitchen_taken_at TIMESTAMP,
  shopping_total NUMERIC(10,2),
  share_token VARCHAR(64) UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE plan_meals (
  id SERIAL PRIMARY KEY,
  plan_id INTEGER NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
  recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE RESTRICT,
  week INTEGER NOT NULL DEFAULT 1 CHECK (week BETWEEN 1 AND 4),
  day_of_week VARCHAR(10) NOT NULL CHECK (day_of_week IN ('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')),
  slot VARCHAR(10) CHECK (slot IN ('breakfast', 'lunch', 'dinner')),
  servings INTEGER,
  cost NUMERIC(10,2),
  is_leftover BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (plan_id, week, day_of_week, slot)
);

CREATE TABLE shopping_items (
  id SERIAL PRIMARY KEY,
  plan_id INTEGER NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
  ingredient_id INTEGER REFERENCES ingredients(id) ON DELETE SET NULL,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  supermarket_id INTEGER REFERENCES supermarkets(id) ON DELETE SET NULL,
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

CREATE TABLE activity (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  message VARCHAR(300) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- One row with the choices an admin can change on the Settings page.
CREATE TABLE app_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  ai_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ai_plans_per_user INTEGER NOT NULL DEFAULT 5 CHECK (ai_plans_per_user BETWEEN 1 AND 100),
  ai_plans_per_day INTEGER NOT NULL DEFAULT 50 CHECK (ai_plans_per_day BETWEEN 1 AND 10000),
  low_stock_level INTEGER NOT NULL DEFAULT 10 CHECK (low_stock_level BETWEEN 1 AND 1000),
  approve_supermarkets BOOLEAN NOT NULL DEFAULT TRUE
);
INSERT INTO app_settings DEFAULT VALUES;

CREATE INDEX idx_products_ingredient ON products (ingredient_id);
CREATE INDEX idx_meal_plans_user ON meal_plans (user_id, created_at);
CREATE INDEX idx_shopping_items_plan ON shopping_items (plan_id);
CREATE INDEX idx_shopping_items_supermarket ON shopping_items (supermarket_id);
CREATE INDEX idx_activity_created ON activity (created_at);
CREATE INDEX idx_ai_requests_user ON ai_requests (user_id, created_at);
