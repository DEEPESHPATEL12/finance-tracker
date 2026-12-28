import { Router } from 'express';
import { query } from '../db/pool.js';
import { HttpError } from '../lib/errors.js';
import { ownedRows } from '../lib/owned.js';
import { check, money, oneOf, optional, text } from '../lib/validate.js';

export const categoryRoutes = Router();
const categories = ownedRows('categories', 'id, name, kind, monthly_budget');

const editable = { name: text({ max: 40 }), monthly_budget: optional(money()) };

categoryRoutes.get('/', async (req, res) => {
  const { rows } = await query(
    'SELECT id, name, kind, monthly_budget FROM categories WHERE user_id = $1 ORDER BY kind, name',
    [req.userId]
  );
  res.json(rows);
});

categoryRoutes.post('/', async (req, res) => {
  const values = check(req.body, { ...editable, kind: oneOf(['income', 'expense']) });
  if (values.kind === 'income' && values.monthly_budget !== null) {
    throw new HttpError(400, 'Check the highlighted fields.', { monthly_budget: 'Only spending categories can have a budget.' });
  }
  res.status(201).json(await categories.create(req, values));
});

// A category's kind is fixed: changing it would turn past expenses into income.
categoryRoutes.patch('/:id', async (req, res) => {
  res.json(await categories.update(req, editable, { partial: true }));
});

categoryRoutes.delete('/:id', async (req, res) => {
  await categories.remove(req);
  res.status(204).end();
});
