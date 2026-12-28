import { Router } from 'express';
import { query } from '../db/pool.js';

export const rateRoutes = Router();

// to_base: what one unit of each currency is worth in the user's main currency.
rateRoutes.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT u.currency, u.to_base::float8 AS to_base, r.rate_date
     FROM user_rates u JOIN exchange_rates r USING (currency) WHERE u.user_id = $1 ORDER BY u.currency`,
    [req.userId]
  );
  res.json({
    date: rows.find((r) => r.rate_date)?.rate_date ?? null,
    rates: Object.fromEntries(rows.map((r) => [r.currency, r.to_base])),
  });
});
