# Finance Tracker

A full-stack app for tracking income, spending, wallets and savings goals in several currencies.

**Live app:** <https://finance-tracker-6o7a.onrender.com> (free hosting, so the first visit can take about a minute to load)

**Stack:** React, Node.js, Express, PostgreSQL, Chart.js

![Home page with total balance, wallet cards and recent activity](docs/screenshots/home.png)

## Screenshots

### Analytics

Drag the two white handles to measure the change between any two days.

![Analytics page with the balance chart and period totals](docs/screenshots/analytics.png)

### Wallets

![Wallets page with accounts in rupees, dollars and euros](docs/screenshots/wallets.png)

### Activity

![Activity page with search, filters and a list of transactions](docs/screenshots/activity.png)

### On a phone

<p>
  <img src="docs/screenshots/phone-home.png" alt="Home page on a phone" width="31%">
  <img src="docs/screenshots/phone-analytics.png" alt="Analytics page on a phone" width="31%">
  <img src="docs/screenshots/phone-wallets.png" alt="Wallets page on a phone" width="31%">
</p>

The screenshots show the demo account with sample data.

## What it does

- Records income and expenses by category and wallet, with search, filters and CSV download
- Keeps wallets in INR, USD, EUR, GBP and CAD, and shows one total in your main currency
- Moves money between wallets, including between currencies
- Shows your balance over time. Drag the two handles to measure the change between any two days
- Compares income with expenses, breaks spending down by category and tracks monthly budgets
- Tracks savings goals

## Run it on your computer

You need [Node.js](https://nodejs.org) 20.19+ or 22.12+ and [PostgreSQL](https://www.postgresql.org/download/) 14 or newer.

1. Install the packages:

   ```bash
   npm install
   ```

2. Make a copy of `.env.example` named `.env`. In it, put your PostgreSQL password into `DATABASE_URL`, and set `JWT_SECRET` to the output of:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

3. Create the database and its tables:

   ```bash
   npm run db:setup
   ```

4. Optional: add a demo account with a year of sample data. Log in with `demo@example.com` and `demo-password`.

   ```bash
   npm run db:seed
   ```

5. Build the page and start the server, then open <http://localhost:3000>:

   ```bash
   npm run build
   ```

   ```bash
   npm start
   ```

While changing code, use `npm run dev` instead and open <http://localhost:5173>. It reloads as you save.

Run the tests with `npm test`. They use a separate database, `finance_tracker_test`, and never touch your data.

## How it is organised

```
client/src/
  pages/      one file per screen
  forms/      dialogs for adding and editing
  charts/     Chart.js charts and small SVG charts
  ui/         buttons, fields, dialog, icons
  data.jsx    logged-in user, and useApi() for loading data
src/
  routes/     API endpoints
  middleware/ login check and error handling
  lib/        validation, exchange rates, shared row access
  db/         schema, connection, setup and demo data
tests/        API tests against a real database
```

## API

All paths start with `/api`. Everything except register, login and logout needs a login.

| Area | Endpoints |
| --- | --- |
| Account | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me` |
| Transactions | `GET /transactions`, `POST /transactions`, `GET /transactions/:id`, `PUT /transactions/:id`, `DELETE /transactions/:id`, `GET /transactions/export.csv` |
| Wallets | `GET /wallets`, `POST /wallets`, `PATCH /wallets/:id`, `DELETE /wallets/:id` |
| Transfers | `GET /transfers`, `POST /transfers`, `DELETE /transfers/:id` |
| Categories | `GET /categories`, `POST /categories`, `PATCH /categories/:id`, `DELETE /categories/:id` |
| Goals | `GET /goals`, `POST /goals`, `PATCH /goals/:id`, `DELETE /goals/:id`, `POST /goals/:id/contributions` |
| Reports | `GET /reports/summary`, `GET /reports/balance`, `GET /reports/cashflow`, `GET /reports/categories` |
| Rates | `GET /rates` |

## Design decisions

- **Balances are calculated, never stored.** They come from the transactions and transfers, so they cannot drift out of step.
- **The database enforces ownership.** Composite foreign keys mean a transaction can only use a wallet and category of the same user, and an expense can never use an income category.
- **Money is `NUMERIC` and is added up in SQL**, which avoids floating-point errors such as 0.1 + 0.2.
- **Each amount stays in its wallet's currency.** Totals are converted at the latest saved rate, including for past dates, so history shows how your money moved and not how exchange rates did.
- **Exchange rates** come from [Frankfurter](https://frankfurter.dev) (European Central Bank data, free, no key) at start-up and every 12 hours. If it cannot be reached, the last saved rates are used. A new install starts with approximate built-in rates, and the Wallets page says so.
- **Logins** use a signed token in an `httpOnly`, `SameSite=Strict` cookie, bcrypt password hashes and a limit on repeated attempts.
- **All queries are parameterised**, and input is validated before it reaches the database.

## Put it online for free

The app runs on [Render](https://render.com) and its database on [Neon](https://neon.com). `render.yaml` holds the settings.

1. In Neon, create a project in the Singapore region and copy its connection string.
2. Open <https://render.com/deploy?repo=https://github.com/DEEPESHPATEL12/finance-tracker>, paste the connection string as `DATABASE_URL`, and deploy.

Render makes its own `JWT_SECRET`, the tables are created on the first start, and each push to `main` deploys again. On the free plan the app sleeps after 15 minutes without visitors, so the next visit takes about a minute to load.

On any other host, set `NODE_ENV=production`, `DATABASE_URL` and `JWT_SECRET`, then use the two commands from `render.yaml`.
