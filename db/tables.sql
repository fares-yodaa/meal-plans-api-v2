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
