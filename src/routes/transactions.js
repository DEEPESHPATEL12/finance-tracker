import { Router } from 'express';
import { query } from '../db/pool.js';
import { ownedRows } from '../lib/owned.js';
import { check, date, id, integer, money, oneOf, optional, text } from '../lib/validate.js';

export const transactionRoutes = Router();
const transactions = ownedRows('transactions', 'id, kind, amount, note, occurred_on, wallet_id, category_id');

const kind = oneOf(['income', 'expense']);
const rules = {
  kind,
  amount: money(),
  note: optional(text({ max: 140 }), ''),
  occurred_on: date(),
  wallet_id: id,
  category_id: id,
};

/** Turns the query string into a parameterised WHERE clause shared by the list and the CSV export. */
function filters(req) {
  const f = check(req.query, {
    kind: optional(kind),
    wallet_id: optional(id),
    category_id: optional(id),
    from: optional(date({ allowFuture: true })),
    to: optional(date({ allowFuture: true })),
    q: optional(text({ max: 100 })),
  });
  const where = ['t.user_id = $1'];
  const params = [req.userId];
  const add = (value, condition) => {
    if (value === null) return;
    params.push(value);
    where.push(condition(`$${params.length}`));
  };
  add(f.kind, (p) => `t.kind = ${p}`);
  add(f.wallet_id, (p) => `t.wallet_id = ${p}`);
  add(f.category_id, (p) => `t.category_id = ${p}`);
  add(f.from, (p) => `t.occurred_on >= ${p}`);
  add(f.to, (p) => `t.occurred_on <= ${p}`);
  // strpos treats % and _ as ordinary characters, unlike LIKE.
  add(f.q, (p) => `(strpos(lower(t.note), lower(${p})) > 0 OR strpos(lower(c.name), lower(${p})) > 0)`);
  return { where: where.join(' AND '), params };
}

const SELECT = `
  SELECT t.id, t.kind, t.amount, t.note, t.occurred_on, t.wallet_id, t.category_id,
         c.name AS category, w.name AS wallet, w.currency
  FROM transactions t
  JOIN categories c ON c.id = t.category_id
  JOIN wallets w ON w.id = t.wallet_id`;

transactionRoutes.get('/', async (req, res) => {
  const { where, params } = filters(req);
  const { limit, page } = check(req.query, {
    limit: optional(integer({ min: 1, max: 100 }), 30),
    page: optional(integer({ min: 1, max: 100_000 }), 1),
  });
  const [list, totals] = await Promise.all([
    query(
      `${SELECT} WHERE ${where} ORDER BY t.occurred_on DESC, t.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, (page - 1) * limit]
    ),
    query(
      `SELECT COUNT(*)::int AS total
       FROM transactions t JOIN categories c ON c.id = t.category_id WHERE ${where}`,
      params
    ),
  ]);
  res.json({ items: list.rows, page, limit, total: totals.rows[0].total });
});

// Declared before /:id, otherwise "export.csv" would be read as an id.
transactionRoutes.get('/export.csv', async (req, res) => {
  const { where, params } = filters(req);
  const { rows } = await query(`${SELECT} WHERE ${where} ORDER BY t.occurred_on DESC, t.id DESC`, params);
  // Text starting with = + - @ would run as a formula in Excel, so it gets a leading quote.
  const cell = (value) => `"${String(value).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  const lines = rows.map((r) =>
    [r.occurred_on, r.kind, cell(r.category), cell(r.wallet), r.currency, r.amount.toFixed(2), cell(r.note)].join(',')
  );
  res.type('text/csv').attachment('transactions.csv');
  // The leading mark tells Excel the file is UTF-8.
  res.send('\uFEFF' + ['Date,Type,Category,Wallet,Currency,Amount,Note', ...lines].join('\r\n'));
});

transactionRoutes.get('/:id', async (req, res) => {
  res.json(await transactions.get(req));
});

transactionRoutes.post('/', async (req, res) => {
  res.status(201).json(await transactions.create(req, check(req.body, rules)));
});

transactionRoutes.put('/:id', async (req, res) => {
  res.json(await transactions.update(req, rules));
});

transactionRoutes.delete('/:id', async (req, res) => {
  await transactions.remove(req);
  res.status(204).end();
});
