# Meal Plan API

Express and PostgreSQL REST API for the Meal Plan budget app. Shoppers browse recipes and build meal plans within a set budget in JOD, and admins manage recipes and users.

## Live Demo

- Website: https://meal-plans-web-special-topics.vercel.app
- API: https://meal-plans-api-speical-topics.vercel.app

Shopper demo login:
- Email: `shopper@mealplan.local`
- Password: `Shopper123!`

The admin login is shared with the instructor privately.

## Features

- User registration, sign-in, current user lookup, and name editing using bcrypt and JWT
- Role-based access control separating shoppers and admins
- Full recipe management (list, search, view, create, update, delete) with validation and conflict protection
- Meal plan management with owner-only access and server-side budget enforcement
- Admin recipe lookup via TheMealDB API with timeout and error handling

## Technologies

- Node.js and Express
- PostgreSQL with plain SQL (`pg`)
- `bcryptjs` for password hashing
- `jsonwebtoken` for JWT authentication
- `cors` and `dotenv`

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a PostgreSQL database and run `schema.sql` to create the four tables (`users`, `recipes`, `meal_plans`, `plan_meals`), 15 JOD recipes, and the seeded admin and shopper accounts:
   ```bash
   createdb meal_plans_v1
   psql meal_plans_v1 -f schema.sql
   ```
3. Copy `.env.example` to `.env` and fill in your local values for these environment variables:
   - `PORT`
   - `DATABASE_URL`
   - `JWT_SECRET`
   - `CLIENT_URL`
4. Start the server:
   ```bash
   npm start
   ```

## API Endpoints

### Health
- `GET /api/health` — Check that the API is running

### Accounts
- `POST /api/auth/register` — Register a new shopper account
- `POST /api/auth/login` — Sign in and receive a JWT
- `GET /api/auth/me` — Return the signed-in user
- `PATCH /api/auth/me` — Update the signed-in user's name

### Users (Admin only)
- `GET /api/users` — List all users
- `DELETE /api/users/:id` — Delete a user and their meal plans

### Recipes
- `GET /api/recipes?search=` — List recipes with optional title/category search
- `GET /api/recipes/:id` — Get one recipe
- `POST /api/recipes` — Create a recipe (admin only)
- `PUT /api/recipes/:id` — Update a recipe (admin only)
- `DELETE /api/recipes/:id` — Delete a recipe (admin only; returns 409 if used in a meal plan)

### Meal Plans
- `GET /api/plans` — List the signed-in user's meal plans with totals
- `POST /api/plans` — Create a meal plan with name, budget, and number of people
- `GET /api/plans/:id` — Get one meal plan and its meals (owner only)
- `PUT /api/plans/:id` — Rename a meal plan (owner only)
- `DELETE /api/plans/:id` — Delete a meal plan (owner only)
- `POST /api/plans/:id/meals` — Add a recipe to a day (owner only; refuses if total exceeds budget)
- `DELETE /api/plans/:id/meals/:mealId` — Remove a recipe from a plan (owner only)

### TheMealDB (Admin only)
- `GET /api/themealdb/search?q=` — Search TheMealDB recipes to prefill the recipe form
