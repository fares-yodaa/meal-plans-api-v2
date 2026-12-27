# EatEase v1 - Requirements

Figma: https://www.figma.com/design/vZJE0jOBbf1SnwFs6dVNwh/EatEase

Design: the app is called EatEase. The new design uses one accent colour, green #15803D, and the Inter font.

Instructor approval date: [to be added]

## User Requirements (P3)

1. A visitor can see the Home page (/), which explains what the app does, shows three steps (set a budget, pick meals, stay within it) and three recipes, and has Get started and Sign in buttons. A visitor who is already signed in is sent to the dashboard.
2. A visitor can register for an account with a name, email and password. Every new account is a shopper account.
3. A user can sign in, sign out and edit their name using a small form opened from the header.
4. A shopper can browse recipes and search for recipes, and can see each recipe's cost per serving in JOD.
5. A shopper can create a meal plan with a name, a budget in JOD and a number of people, view their plans, and rename or delete a plan.
6. A shopper can add recipes to a plan by day and remove them. The plan shows the total cost, calculated as the sum of each meal's cost per serving multiplied by the number of people, compared with the budget.
7. A shopper cannot add a recipe that takes the plan over budget and sees a clear message explaining why. A shopper can only open and change their own plans.
8. An admin can add, edit and delete recipes using one form for adding and editing. An admin cannot delete a recipe that is used in a meal plan.
9. An admin can search TheMealDB and use a search result to fill in the recipe form, then enter the cost per serving.
10. An admin can view the list of users and delete users.
11. After signing in, a user lands on the Dashboard (/dashboard). A shopper sees a greeting, a New plan button, the latest plan with a bar showing cost against budget, and their other plans or a friendly message if there are none. An admin sees the number of users and recipes, with links to manage them.

## System Requirements

- Use plain JavaScript, plain CSS and plain SQL, with no comments in the code.
- Build the frontend with React and Vite, and the backend with Express and PostgreSQL.
- Store data in four tables: users, recipes, meal_plans and plan_meals.
- Hash passwords with bcrypt and authenticate users with a JWT. Check authentication and roles on the server, protect frontend routes, and hide admin controls from shoppers.
- Validate input in both the form and the API. Return 400 for invalid input, 401 for unauthenticated requests, 403 for forbidden requests, 404 for missing records, and 409 when deleting a recipe used in a plan.
- Call TheMealDB API from the Express backend and show a clear message if it does not respond.
- Use responsive design for phone, tablet and desktop screens, following the Figma wireframes.
- Show loading, empty and error states.
- Deploy the frontend and backend to Vercel with a PostgreSQL database, keeping secrets in environment variables.

## Database Tables (P4)

- **users**: Stores each account's name, email, hashed password and role so users can sign in and the app can distinguish shoppers from admins.
- **recipes**: Stores the recipes that admins manage and shoppers browse, including the cost per serving in JOD.
- **meal_plans**: Stores each shopper's meal plans with a name, budget and number of people.
- **plan_meals**: Links recipes to meal plans and records the day of each meal, allowing a plan to contain many recipes and a recipe to be used in many plans.

## Relationships

- users to meal_plans (1 : N): deleting a user deletes their meal plans (ON DELETE CASCADE).
- meal_plans to plan_meals (1 : N): deleting a meal plan deletes its meals (ON DELETE CASCADE).
- recipes to plan_meals (1 : N): a recipe used in a meal plan cannot be deleted (ON DELETE RESTRICT); the API returns 409.

## Screens

1. Home (/)
2. Sign In
3. Register
4. Dashboard (/dashboard)
5. Recipes, including the Edit Name form opened from the header
6. Recipe Form, for adding and editing a recipe
7. My Plans
8. One Plan
9. Users
