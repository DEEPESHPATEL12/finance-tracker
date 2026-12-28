import { Router } from 'express';
import { query } from '../db/pool.js';
import { ownedRows } from '../lib/owned.js';
import { CURRENCIES } from '../lib/currencies.js';
import { check, last4, money, oneOf, optional, text } from '../lib/validate.js';

export const walletRoutes = Router();
const wallets = ownedRows('wallets', 'id, name, type, currency, last4, opening_balance');

const rules = {
  name: text({ max: 40 }),
  type: oneOf(['bank', 'cash', 'card', 'upi', 'savings']),
  last4: optional(last4),
  opening_balance: optional(money({ min: -999_999_999 }), 0),
};

// A wallet's currency is fixed once created: changing it would re-label past amounts.
const createRules = { ...rules, currency: oneOf(CURRENCIES) };

// Each wallet comes with its balance and the money moved in each of the last 10 weeks.
walletRoutes.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT w.id, w.name, w.type, w.currency, w.last4, w.opening_balance, b.balance,
            ROUND(b.balance * r.to_base, 2) AS base_balance,
            ARRAY(SELECT COALESCE(SUM(t.amount), 0)::float8
                  FROM generate_series(9, 0, -1) AS week
                  LEFT JOIN transactions t
                    ON t.wallet_id = w.id
                   AND t.occurred_on >  CURRENT_DATE - (week + 1) * 7
                   AND t.occurred_on <= CURRENT_DATE - week * 7
                  GROUP BY week ORDER BY week DESC) AS activity
     FROM wallets w JOIN wallet_balances b ON b.wallet_id = w.id
     JOIN user_rates r ON r.user_id = w.user_id AND r.currency = w.currency
     WHERE w.user_id = $1 ORDER BY w.id`,
    [req.userId]
  );
  res.json(rows);
});

walletRoutes.post('/', async (req, res) => {
  res.status(201).json(await wallets.create(req, check(req.body, createRules)));
});

walletRoutes.patch('/:id', async (req, res) => {
  res.json(await wallets.update(req, rules, { partial: true }));
});

walletRoutes.delete('/:id', async (req, res) => {
  await wallets.remove(req);
  res.status(204).end();
});
