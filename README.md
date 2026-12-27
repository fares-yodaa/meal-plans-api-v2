# EatEase API, version 2

Express and PostgreSQL REST API for EatEase, a meal planning and budget app. Version 2 is built on the version 1 code. Shoppers answer a few questions and get a meal plan and shopping list that fit their budget, supermarkets manage their products and stock, and admins manage recipes, users and supermarkets.

Product prices and stock are sample data. They are not real prices from the supermarkets named in the app.

## Live Demo

- Website: https://meal-plans-web-v2.vercel.app
- API: https://meal-plans-api-v2.vercel.app

## What is new in version 2

- A supermarket role, with products, prices, pack sizes and stock
- Generated plans from household questions (people, days, meals, diet, allergies, cuisines, cooking time, budget)
- Optional AI plans using the DeepSeek API, with every answer checked by the server
- Meal swapping, a shopping list in whole packs, and a PDF of the plan
- Comparing supermarkets and moving a plan to another one
- My Kitchen, so food the shopper already has is not bought again
- A spending summary by week, category and supermarket
- Automatic tests, security headers and login rate limiting

Everything from version 1 still works, including plans where the shopper chooses each meal.

## Technologies

- Node.js and Express
- PostgreSQL with plain SQL (`pg`)
- `bcryptjs` and `jsonwebtoken` for accounts
- `helmet`, `cors` and `express-rate-limit`
- `pdfkit` for PDF files
- DeepSeek API for AI plans (optional)

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a new PostgreSQL database and load `schema.sql`. Use an empty database, because the file creates every table and adds the demo data:
   ```bash
   createdb meal_plans_v2
   psql meal_plans_v2 -f schema.sql
   ```
3. Copy `.env.example` to `.env` and fill in the values below.
4. Start the server:
   ```bash
   npm start
   ```

| Variable | Use |
| --- | --- |
| `PORT` | Port for the API, 4000 locally |
| `DATABASE_URL` | PostgreSQL connection |
| `JWT_SECRET` | Long random text used to sign logins |
| `CLIENT_URL` | Address of the website |
| `AI_API_KEY` | DeepSeek key. Leave it empty to use only the EatEase planner |
| `AI_BASE_URL`, `AI_MODEL` | AI provider address and model |
| `AI_PLANS_PER_USER`, `AI_PLANS_PER_DAY` | Daily limits, for one shopper and for the whole app |

On Vercel, also set `NODE_OPTIONS` to `--experimental-require-module`, because the PDF library needs it there.

The key is only read by this server. Never put it in the website, in Git or in a ZIP file.

Shopper demo login: `shopper@mealplan.local` / `Shopper123!`. The admin and supermarket logins are shared with the instructor privately.

## How a plan is made

1. The server removes recipes that break the diet, allergies, disliked foods or cooking time, and recipes the supermarket does not have in stock.
2. The planner tries many combinations and scores them on cost, variety and favourite cuisines. The cost is the price of the whole packs needed, after using My Kitchen.
3. If AI is chosen, DeepSeek receives the safe recipes and the answers and returns recipe ids. No name, email or other account detail is sent.
4. The server checks the AI answer against the database. If it is wrong or over budget it asks once more, and then uses the normal planner.

## Tests

The tests need their own empty PostgreSQL database, because they reset it:

```bash
createdb meal_plans_v2_test
TEST_DATABASE_URL=postgresql://localhost:5432/meal_plans_v2_test npm test
```

The AI tests use a small stand-in server, so they need no key and cost nothing.

## API Endpoints

### Health
- `GET /api/health` - Check that the API is running

### Accounts
- `POST /api/auth/register` - Register a shopper or a supermarket
- `POST /api/auth/login` - Sign in and receive a JWT
- `GET /api/auth/me` - Return the signed-in user
- `PATCH /api/auth/me` - Update the signed-in user's name

### Users (admin)
- `GET /api/users` - List all users
- `DELETE /api/users/:id` - Delete a user

### Recipes and ingredients
- `GET /api/recipes?search=` - List or search recipes
- `GET /api/recipes/:id` - Get one recipe with its ingredients
- `POST /api/recipes`, `PUT /api/recipes/:id`, `DELETE /api/recipes/:id` - Manage recipes (admin)
- `GET /api/ingredients` - List ingredients
- `GET /api/themealdb/search?q=` - Search TheMealDB (admin)

### Supermarkets
- `GET /api/supermarkets` - List supermarkets
- `PATCH /api/supermarkets/:id` - Approve or suspend a supermarket (admin)
- `GET /api/my-store` - The signed-in supermarket, its products and summary
- `POST /api/my-store/products`, `PUT` and `DELETE /api/my-store/products/:id` - Manage products (supermarket)

### Meal plans (shopper, own plans only)
- `GET /api/plans` - List plans with totals
- `POST /api/plans` - Create a plan and choose the meals yourself
- `POST /api/plans/generate` - Generate a plan from the household questions
- `GET`, `PUT` and `DELETE /api/plans/:id` - Open, edit or delete a plan
- `POST /api/plans/:id/meals`, `DELETE /api/plans/:id/meals/:mealId` - Add or remove a meal in a plan you made yourself
- `GET /api/plans/:id/meals/:mealId/options` - Other meals that fit a generated plan
- `PUT /api/plans/:id/meals/:mealId` - Swap a meal
- `PATCH /api/plans/:id/items/:itemId` - Tick a shopping list item
- `GET /api/plans/:id/compare` - Compare the cost in each supermarket
- `PUT /api/plans/:id/supermarket` - Move the plan to another supermarket
- `POST /api/plans/:id/regenerate` - Generate a new plan with the same answers
- `POST /api/plans/:id/use-kitchen` - Take the used food out of My Kitchen
- `GET /api/plans/:id/pdf` - Download the plan as a PDF

### Shopper tools
- `GET /api/kitchen`, `PUT` and `DELETE /api/kitchen/:ingredientId` - My Kitchen
- `GET /api/preferences` - The last household answers
- `GET /api/spending?weeks=4|8|12` - Spending summary
- `GET /api/ai/status` - Whether AI plans are available, and how many are left today
