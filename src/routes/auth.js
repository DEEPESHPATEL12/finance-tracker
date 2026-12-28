import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { inTransaction, query, setClause } from '../db/pool.js';
import { createDefaults } from '../db/defaults.js';
import { HttpError } from '../lib/errors.js';
import { CURRENCIES } from '../lib/currencies.js';
import { check, email, money, oneOf, optional, text } from '../lib/validate.js';
import { endSession, requireAuth, startSession } from '../middleware/auth.js';

export const authRoutes = Router();

const PUBLIC_FIELDS = 'id, name, email, currency, income_goal';
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

const password = (value) => {
  if (typeof value !== 'string' || value.length < 8) throw new Error('Use at least 8 characters.');
  // bcrypt ignores everything after 72 bytes.
  if (Buffer.byteLength(value) > 72) throw new Error('Use a shorter password.');
  return value;
};

const limiter = (options) => rateLimit({
  windowMs: 15 * 60 * 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Try again in 15 minutes.' },
  ...options,
});

// Tight limit per account, to stop password guessing, and a wider one per address.
// Together they keep people who share an address from locking each other out.
const slowDown = [
  limiter({ limit: 100 }),
  limiter({
    limit: 20,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)} ${String(req.body?.email ?? '').trim().toLowerCase()}`,
  }),
];

authRoutes.post('/register', slowDown, async (req, res) => {
  const input = check(req.body, { name: text({ max: 80 }), email, password });
  const hash = await bcrypt.hash(input.password, 12);
  const user = await inTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING RETURNING ${PUBLIC_FIELDS}`,
      [input.name, input.email, hash]
    );
    if (!rows[0]) throw new HttpError(409, 'Check the highlighted fields.', { email: 'This email already has an account. Log in instead.' });
    await createDefaults(client, rows[0].id);
    return rows[0];
  });
  startSession(res, user.id);
  res.status(201).json(user);
});

authRoutes.post('/login', slowDown, async (req, res) => {
  const input = check(req.body, { email, password: (v) => (typeof v === 'string' && v ? v : (() => { throw new Error('Enter your password.'); })()) });
  const { rows: [found] } = await query(`SELECT ${PUBLIC_FIELDS}, password_hash FROM users WHERE email = $1`, [input.email]);
  // Compare even when the email is unknown, so timing does not reveal who has an account.
  const matches = await bcrypt.compare(input.password, found?.password_hash ?? DUMMY_HASH);
  if (!found || !matches) throw new HttpError(401, 'Email or password is incorrect.');
  const { password_hash, ...user } = found;
  startSession(res, user.id);
  res.json(user);
});

authRoutes.post('/logout', (req, res) => {
  endSession(res);
  res.status(204).end();
});

authRoutes.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = $1`, [req.userId]);
  if (!rows[0]) throw new HttpError(401, 'Log in to continue.');
  res.json(rows[0]);
});

authRoutes.patch('/me', requireAuth, async (req, res) => {
  const values = check(req.body, {
    name: text({ max: 80 }),
    currency: oneOf(CURRENCIES),
    income_goal: optional(money()),
  }, { partial: true });
  const user = await inTransaction(async (client) => {
    const { rows: [before] } = await client.query('SELECT currency FROM users WHERE id = $1 FOR UPDATE', [req.userId]);
    if (!before) throw new HttpError(401, 'Log in to continue.');
    // Budgets and goals are kept in the main currency, so convert them when it changes.
    if (values.currency && values.currency !== before.currency) {
      const { rows: [{ rate }] } = await client.query(
        `SELECT (SELECT per_usd FROM exchange_rates WHERE currency = $1)
              / (SELECT per_usd FROM exchange_rates WHERE currency = $2) AS rate`,
        [values.currency, before.currency]
      );
      // GREATEST keeps tiny amounts from rounding to zero, which the tables do not allow.
      await client.query('UPDATE users SET income_goal = GREATEST(ROUND(income_goal * $1::numeric, 2), 0.01) WHERE id = $2 AND income_goal IS NOT NULL', [rate, req.userId]);
      await client.query('UPDATE categories SET monthly_budget = GREATEST(ROUND(monthly_budget * $1::numeric, 2), 0.01) WHERE user_id = $2 AND monthly_budget IS NOT NULL', [rate, req.userId]);
      await client.query('UPDATE goals SET target_amount = GREATEST(ROUND(target_amount * $1::numeric, 2), 0.01), saved_amount = ROUND(saved_amount * $1::numeric, 2) WHERE user_id = $2', [rate, req.userId]);
    }
    const set = setClause(values);
    const { rows: [updated] } = await client.query(
      `UPDATE users SET ${set.sql} WHERE id = $${set.next} RETURNING ${PUBLIC_FIELDS}`,
      [...set.params, req.userId]
    );
    return updated;
  });
  res.json(user);
});
