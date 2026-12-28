import { Router } from 'express';
import { query } from '../db/pool.js';
import { HttpError } from '../lib/errors.js';
import { ownedRows } from '../lib/owned.js';
import { check, date, money, optional, text } from '../lib/validate.js';

export const goalRoutes = Router();
const COLUMNS = 'id, name, target_amount, saved_amount, target_date';
const goals = ownedRows('goals', COLUMNS);

const rules = {
  name: text({ max: 60 }),
  target_amount: money(),
  target_date: optional(date({ allowFuture: true })),
};

goalRoutes.get('/', async (req, res) => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM goals WHERE user_id = $1 ORDER BY id`, [req.userId]);
  res.json(rows);
});

goalRoutes.post('/', async (req, res) => {
  res.status(201).json(await goals.create(req, check(req.body, rules)));
});

goalRoutes.patch('/:id', async (req, res) => {
  res.json(await goals.update(req, rules, { partial: true }));
});

goalRoutes.delete('/:id', async (req, res) => {
  await goals.remove(req);
  res.status(204).end();
});

// Adding in SQL (saved = saved + x) keeps two quick requests from overwriting each other.
goalRoutes.post('/:id/contributions', async (req, res) => {
  const goal = await goals.get(req);
  const { amount } = check(req.body, { amount: money({ min: -999_999_999 }) });
  if (amount === 0) throw new HttpError(400, 'Check the highlighted fields.', { amount: 'Enter an amount.' });
  const { rows } = await query(
    `UPDATE goals SET saved_amount = saved_amount + $1
     WHERE id = $2 AND user_id = $3 AND saved_amount + $1 >= 0 RETURNING ${COLUMNS}`,
    [amount, goal.id, req.userId]
  );
  if (!rows[0]) throw new HttpError(400, 'Check the highlighted fields.', { amount: 'You cannot take out more than is saved.' });
  res.json(rows[0]);
});
