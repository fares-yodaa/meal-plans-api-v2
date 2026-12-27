# EatEase version 2 - Requirements

Figma: https://www.figma.com/design/vZJE0jOBbf1SnwFs6dVNwh/EatEase

Version 2 is built on the version 1 code and follows the Figma wireframes: black, white and grey, the Inter font, and the same cards, buttons and forms on every page.

## User Requirements

### Kept from version 1

1. A visitor can see the Home page, register, sign in and sign out.
2. A shopper can browse and search recipes and see the cost per serving in JOD.
3. A shopper can create a plan and choose the meals for each day. The app refuses a meal that takes the plan over budget.
4. An admin can add, edit and delete recipes, fill the form from TheMealDB, and manage users.

### New in version 2

5. A shopper sets a budget, a plan length (1 to 7 days, two weeks or four weeks) and one supermarket or several in a city, and then answers ten short questions about the household and food. The answers are remembered for next time.
6. The app generates a plan within the budget, using only recipes that fit the answers and products that are in stock. If the budget is too low, it says the lowest budget that works.
7. A shopper can let AI choose the meals. If AI is not set up, is over its daily limit or gives a wrong answer, the EatEase planner makes the plan instead.
8. A shopper can swap one meal for another and see the change in price first.
9. A shopper gets a shopping list in whole packs, can tick what they bought, can share the list with a link and stop sharing it, and can download the plan as a PDF.
10. A shopper can compare the cost of the same meals in each supermarket and move the plan.
11. A shopper can list food they already have in My Kitchen, and new plans buy only what is missing.
12. A shopper can see planned cost against budget by week, category and supermarket.
13. A supermarket can register, wait for approval, and manage its products, prices and stock.
14. An admin can add, approve, reject or suspend supermarkets, and give recipes ingredients, cooking time and steps.
15. Anyone signed in can open a recipe to see its ingredients, steps, allergens and estimated nutrition.
16. A user can change their account details and password. A shopper can also delete their account, edit saved preferences and save recipes.
17. A supermarket can edit its profile, add a photo and description to a product, and add or update many products from a CSV file. If one row is wrong, nothing is imported.
18. A supermarket can suggest a recipe. Shoppers see it only after an admin approves it.
19. An admin can change a user's role and suspend or reactivate an account. A suspended user cannot use the app.
20. An admin can see pending approvals, recent activity and plans per week, download a CSV report, and change the app settings.

## System Requirements

- React and Vite frontend, Express backend, PostgreSQL with plain SQL, plain JavaScript and plain CSS.
- Check sign-in, role and ownership on the server for every protected request. A shopper can only open their own plans, and a supermarket can only change its own products.
- Validate input in the form and in the API, and return the correct status code with a clear message.
- Hash passwords, limit failed sign-in attempts and send security headers.
- Keep the AI key on the server. Send the AI provider no names, emails or account details, and check its answer against the database.
- Save each plan in one database transaction, so a failed plan leaves nothing behind.
- Work on phone, tablet and desktop, and show loading, empty and error states.
- Test the planner, the API and the AI checks automatically.

## Database Tables

| Table | Stores |
| --- | --- |
| users | Accounts, with the role shopper, supermarket or admin |
| supermarkets | Each supermarket, its owner and status |
| ingredients | Ingredients with unit, allergens and an optional substitute |
| products | A supermarket's packs, prices and stock |
| recipes | Recipes with meal type, cuisine, cooking time, servings and steps |
| recipe_ingredients | How much of each ingredient a recipe needs |
| shopper_preferences | The last household answers of each shopper |
| saved_recipes | Recipes each shopper saved |
| product_photos | One photo for each product |
| kitchen_items | Food each shopper already has |
| meal_plans | Plans made by the shopper, the planner or AI |
| plan_meals | The meals in each plan |
| shopping_items | The shopping list of each generated plan |
| ai_requests | AI requests, used for the daily limits |
| activity | Recent actions shown to admins |
| app_settings | The settings an admin can change |

## Relationships

- Deleting a user deletes their plans, preferences and kitchen (ON DELETE CASCADE).
- Deleting a plan deletes its meals and shopping list (ON DELETE CASCADE).
- A recipe used in a plan cannot be deleted (ON DELETE RESTRICT), and the API returns 409.
- An ingredient used by a recipe or a product cannot be deleted (ON DELETE RESTRICT).

## Screens

1. Home
2. Sign In
3. Register, for a shopper or a supermarket
4. Dashboard, for each role
5. Recipes
6. One Recipe
7. Recipe Form (admin, and suggestions from supermarkets)
8. My Plans
9. New Plan questions
10. One Plan, generated or made by the shopper
11. My Kitchen
12. Spending
13. Profile and preferences
14. Shared shopping list
15. Products (supermarket)
16. Store profile (supermarket)
17. Supermarkets (admin)
18. Users (admin)
19. Settings (admin)
