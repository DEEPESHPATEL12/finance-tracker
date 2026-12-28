import { Router } from 'express';
import { query } from '../db/pool.js';
import { HttpError } from '../lib/errors.js';
import { ownedRows } from '../lib/owned.js';
import { check, date, id, money, optional } from '../lib/validate.js';

export const transferRoutes = Router();
const transfers = ownedRows('transfers', 'id, from_wallet_id, to_wallet_id, amount, received, occurred_on');

transferRoutes.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT t.id, t.amount, t.received, t.occurred_on,
            a.name AS from_wallet, a.currency AS from_currency,
            b.name AS to_wallet, b.currency AS to_currency
     FROM transfers t
     JOIN wallets a ON a.id = t.from_wallet_id
     JOIN wallets b ON b.id = t.to_wallet_id
     WHERE t.user_id = $1 ORDER BY t.occurred_on DESC, t.id DESC LIMIT 20`,
    [req.userId]
  );
  res.json(rows);
});

transferRoutes.post('/', async (req, res) => {
  const values = check(req.body, {
    from_wallet_id: id, to_wallet_id: id, amount: money(), received: optional(money()), occurred_on: date(),
  });
  if (values.from_wallet_id === values.to_wallet_id) {
    throw new HttpError(400, 'Check the highlighted fields.', { to_wallet_id: 'Choose a different wallet.' });
  }
  const { rows } = await query('SELECT id, currency FROM wallets WHERE user_id = $1 AND id = ANY($2::int[])', [
    req.userId, [values.from_wallet_id, values.to_wallet_id],
  ]);
  if (rows.length === 2 && rows[0].currency === rows[1].currency) values.received = values.amount;
  if (values.received === null) {
    throw new HttpError(400, 'Check the highlighted fields.', { received: 'Enter how much arrived.' });
  }
  res.status(201).json(await transfers.create(req, values));
});

transferRoutes.delete('/:id', async (req, res) => {
  await transfers.remove(req);
  res.status(204).end();
});
