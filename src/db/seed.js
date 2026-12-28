// Creates a demo account with a year of sample records. Re-running resets it.
import bcrypt from 'bcryptjs';
import { inTransaction, pool } from './pool.js';
import { createDefaults } from './defaults.js';

if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed a production database.');

const EMAIL = 'demo@example.com';
const PASSWORD = 'demo-password';

// Small repeatable random generator, so every run gives the same data shape.
let state = 7;
const random = () => ((state = (state * 16807) % 2147483647) / 2147483647);
const between = (min, max) => Math.round(min + random() * (max - min));
const pick = (list) => list[Math.floor(random() * list.length)];

const today = new Date();
const dayString = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const SPENDING = [
  { category: 'Food', chance: 0.62, min: 60, max: 520, notes: ['Groceries', 'Lunch', 'Chai and snacks', 'Dinner out'], wallets: ['UPI', 'Cash'] },
  { category: 'Transport', chance: 0.38, min: 30, max: 260, notes: ['Auto', 'Petrol', 'Bus pass top-up'], wallets: ['UPI', 'Cash'] },
  { category: 'Shopping', chance: 0.09, min: 400, max: 2600, notes: ['Clothes', 'Headphones', 'Home supplies'], wallets: ['Bank account', 'UPI'] },
  { category: 'Entertainment', chance: 0.1, min: 150, max: 700, notes: ['Movie tickets', 'Cricket turf', 'Game'], wallets: ['UPI'] },
  { category: 'Health', chance: 0.03, min: 200, max: 1400, notes: ['Medicines', 'Check-up'], wallets: ['UPI', 'Cash'] },
  { category: 'Education', chance: 0.035, min: 300, max: 2200, notes: ['Online course', 'Books'], wallets: ['Bank account'] },
];

await inTransaction(async (client) => {
  await client.query('DELETE FROM users WHERE email = $1', [EMAIL]);
  const { rows: [user] } = await client.query(
    `INSERT INTO users (name, email, password_hash, income_goal) VALUES ('Demo User', $1, $2, 45000) RETURNING id`,
    [EMAIL, await bcrypt.hash(PASSWORD, 12)]
  );
  await createDefaults(client, user.id);
  await client.query(`UPDATE wallets SET opening_balance = 24000, last4 = '9154' WHERE user_id = $1 AND name = 'Bank account'`, [user.id]);
  await client.query(`UPDATE wallets SET opening_balance = 3500 WHERE user_id = $1 AND name = 'Cash'`, [user.id]);
  await client.query(`INSERT INTO wallets (user_id, name, type, currency, opening_balance)
     VALUES ($1, 'UPI', 'upi', 'INR', 4000), ($1, 'USD freelance', 'savings', 'USD', 120), ($1, 'Euro card', 'card', 'EUR', 140)`, [user.id]);

  for (const [name, budget] of [['Food', 7000], ['Transport', 2000], ['Shopping', 4000], ['Entertainment', 1200], ['Bills', 2500]]) {
    await client.query('UPDATE categories SET monthly_budget = $1 WHERE user_id = $2 AND name = $3', [budget, user.id, name]);
  }

  const ids = async (table) =>
    Object.fromEntries((await client.query(`SELECT id, name FROM ${table} WHERE user_id = $1`, [user.id])).rows.map((r) => [r.name, r.id]));
  const wallets = await ids('wallets');
  const categories = await ids('categories');

  const add = (kind, category, wallet, amount, note, date) =>
    client.query(
      `INSERT INTO transactions (user_id, wallet_id, category_id, kind, amount, note, occurred_on) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [user.id, wallets[wallet], categories[category], kind, amount, note, date]
    );
  const transfer = (from, to, amount, date) =>
    client.query(
      'INSERT INTO transfers (user_id, from_wallet_id, to_wallet_id, amount, received, occurred_on) VALUES ($1,$2,$3,$4,$4,$5)',
      [user.id, wallets[from], wallets[to], amount, date]
    );

  for (let ago = 365; ago >= 0; ago--) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ago);
    const date = dayString(day);
    const dom = day.getDate();
    if (dom === 1) await add('income', 'Salary', 'Bank account', 28000, 'Internship stipend', date);
    if (dom === 2) await transfer('Bank account', 'UPI', 9500, date);
    if (dom === 3) await add('expense', 'Rent', 'Bank account', 9000, 'Room rent', date);
    if (dom === 6) await add('expense', 'Bills', 'Bank account', between(900, 1700), 'Electricity', date);
    if (dom === 8) await add('expense', 'Bills', 'UPI', 399, 'Mobile recharge', date);
    if (dom === 9) await transfer('Bank account', 'Cash', 4900, date);
    if (dom === 15 && random() < 0.7) await add('income', 'Freelance', 'USD freelance', between(30, 95), 'Overseas client', date);
    if (dom === 20) await add('expense', 'Entertainment', 'Euro card', 4.99, 'Music subscription', date);
    if (random() < 0.06) await add('income', 'Freelance', 'Bank account', between(25, 110) * 100, pick(['Landing page', 'Bug fixes', 'Dashboard work']), date);
    for (const s of SPENDING) {
      if (random() < s.chance) await add('expense', s.category, pick(s.wallets), between(s.min, s.max), pick(s.notes), date);
    }
  }

  const nextYear = today.getFullYear() + 1;
  await client.query(
    `INSERT INTO goals (user_id, name, target_amount, saved_amount, target_date) VALUES
     ($1, 'New laptop', 75000, 42000, $2), ($1, 'Goa trip', 18000, 6500, $3), ($1, 'Emergency fund', 50000, 12000, NULL)`,
    [user.id, `${nextYear}-06-30`, `${nextYear}-03-15`]
  );
});

await pool.end();
console.log(`Demo account ready: ${EMAIL} / ${PASSWORD}`);
