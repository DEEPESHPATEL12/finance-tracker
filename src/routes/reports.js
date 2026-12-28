import { Router } from 'express';
import { query } from '../db/pool.js';
import { check, date, dateRange, integer, oneOf, optional } from '../lib/validate.js';

export const reportRoutes = Router();

// Transactions with their value in the user's main currency, at the latest exchange rate.
const CONVERTED = `
  converted AS (
    SELECT t.kind, t.category_id, t.occurred_on, t.amount * r.to_base AS amount
    FROM transactions t
    JOIN wallets w ON w.id = t.wallet_id
    JOIN user_rates r ON r.user_id = t.user_id AND r.currency = w.currency
    WHERE t.user_id = $1
  )`;

// Totals for a period, next to the same number of days just before it.
reportRoutes.get('/summary', async (req, res) => {
  const { from, to, days } = dateRange(req.query);
  const { rows: [row] } = await query(
    `WITH ${CONVERTED}
     SELECT ROUND(COALESCE(SUM(amount) FILTER (WHERE kind = 'income'  AND occurred_on >= $2::date), 0), 2) AS income,
            ROUND(COALESCE(SUM(amount) FILTER (WHERE kind = 'expense' AND occurred_on >= $2::date), 0), 2) AS expense,
            ROUND(COALESCE(SUM(amount) FILTER (WHERE kind = 'income'  AND occurred_on <  $2::date), 0), 2) AS prev_income,
            ROUND(COALESCE(SUM(amount) FILTER (WHERE kind = 'expense' AND occurred_on <  $2::date), 0), 2) AS prev_expense
     FROM converted WHERE occurred_on BETWEEN $2::date - $4::int AND $3::date`,
    [req.userId, from, to, days]
  );
  res.json({
    from, to, days,
    income: row.income,
    expense: row.expense,
    previous: { income: row.prev_income, expense: row.prev_expense },
  });
});

// Total balance at the end of every day. A window function keeps the running sum,
// so the whole series is one query.
reportRoutes.get('/balance', async (req, res) => {
  const { from, to } = dateRange(req.query);
  const { rows } = await query(
    `WITH moved AS (
       SELECT m.occurred_on, m.amount * r.to_base AS amount
       FROM movements m
       JOIN wallets w ON w.id = m.wallet_id
       JOIN user_rates r ON r.user_id = m.user_id AND r.currency = w.currency
       WHERE m.user_id = $1 AND m.occurred_on <= $3::date
     ), start AS (
       SELECT COALESCE((SELECT SUM(w.opening_balance * r.to_base)
                        FROM wallets w JOIN user_rates r ON r.user_id = w.user_id AND r.currency = w.currency
                        WHERE w.user_id = $1), 0)
            + COALESCE((SELECT SUM(amount) FROM moved WHERE occurred_on < $2::date), 0) AS amount
     ), daily AS (
       SELECT occurred_on, SUM(amount) AS net FROM moved WHERE occurred_on >= $2::date GROUP BY occurred_on
     )
     SELECT day::date AS day,
            ROUND(start.amount + SUM(COALESCE(daily.net, 0)) OVER (ORDER BY day), 2) AS balance
     FROM generate_series($2::date, $3::date, interval '1 day') AS day
     CROSS JOIN start
     LEFT JOIN daily ON daily.occurred_on = day::date
     ORDER BY day`,
    [req.userId, from, to]
  );
  res.json(rows);
});

// Income and expenses per month, ending with the month that contains `to`.
reportRoutes.get('/cashflow', async (req, res) => {
  const { to, months } = check(req.query, {
    to: date({ allowFuture: true }),
    months: optional(integer({ min: 1, max: 24 }), 6),
  });
  const { rows } = await query(
    `WITH ${CONVERTED}
     SELECT to_char(month, 'YYYY-MM') AS month,
            ROUND(COALESCE(SUM(t.amount) FILTER (WHERE t.kind = 'income'), 0), 2)  AS income,
            ROUND(COALESCE(SUM(t.amount) FILTER (WHERE t.kind = 'expense'), 0), 2) AS expense
     FROM generate_series(date_trunc('month', $2::date) - ($3::int - 1) * interval '1 month',
                          date_trunc('month', $2::date), interval '1 month') AS month
     LEFT JOIN converted t
       ON t.occurred_on >= month::date
      AND t.occurred_on < (month + interval '1 month')::date AND t.occurred_on <= $2::date
     GROUP BY month ORDER BY month`,
    [req.userId, to, months]
  );
  res.json(rows);
});

reportRoutes.get('/categories', async (req, res) => {
  const { from, to } = dateRange(req.query);
  const { kind } = check(req.query, { kind: optional(oneOf(['income', 'expense']), 'expense') });
  const { rows } = await query(
    `WITH ${CONVERTED}
     SELECT c.id, c.name, c.monthly_budget, ROUND(SUM(t.amount), 2) AS total, COUNT(*)::int AS count
     FROM converted t JOIN categories c ON c.id = t.category_id
     WHERE t.kind = $2 AND t.occurred_on BETWEEN $3::date AND $4::date
     GROUP BY c.id ORDER BY total DESC`,
    [req.userId, kind, from, to]
  );
  res.json(rows);
});
