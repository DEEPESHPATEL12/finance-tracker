// Runs the real API against a separate database: finance_tracker_test.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';

if (existsSync('.env')) process.loadEnvFile('.env');
const url = new URL(process.env.DATABASE_URL);
url.pathname = '/finance_tracker_test';
process.env.DATABASE_URL = url.href;
process.env.JWT_SECRET ||= 'test-secret';

let server, base, db;

/** A tiny client that remembers its own login cookie, like a separate browser. */
function client() {
  let cookie = '';
  return async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { cookie, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const raw = await res.text();
    const isJson = res.headers.get('content-type')?.includes('json');
    return { status: res.status, body: isJson ? JSON.parse(raw) : raw };
  };
}

const alice = client();
const bob = client();
let bank, cash, food, salary;

before(async () => {
  execFileSync(process.execPath, ['src/db/setup.js'], { env: process.env });
  db = await import('../src/db/pool.js');
  await db.query('TRUNCATE users CASCADE');
  await db.query("UPDATE exchange_rates SET rate_date = NULL, per_usd = CASE currency WHEN 'USD' THEN 1 WHEN 'INR' THEN 88 ELSE per_usd END");
  const { app } = await import('../src/app.js');
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://localhost:${server.address().port}/api`;

  assert.equal((await alice('POST', '/auth/register', { name: 'Alice', email: 'alice@example.com', password: 'correct-horse' })).status, 201);
  assert.equal((await bob('POST', '/auth/register', { name: 'Bob', email: 'bob@example.com', password: 'battery-staple' })).status, 201);
  [bank, cash] = (await alice('GET', '/wallets')).body;
  const categories = (await alice('GET', '/categories')).body;
  food = categories.find((c) => c.name === 'Food');
  salary = categories.find((c) => c.name === 'Salary');
});

after(async () => {
  server?.close();
  await db?.pool.end();
});

const entry = (over) => ({ kind: 'expense', amount: 250.5, occurred_on: '2025-03-10', wallet_id: bank.id, category_id: food.id, note: 'Lunch', ...over });

test('private routes need a login', async () => {
  for (const path of ['/wallets', '/transactions', '/goals', '/auth/me', '/reports/balance']) {
    assert.equal((await client()('GET', path)).status, 401, path);
  }
});

test('login rejects a wrong password and never returns the hash', async () => {
  const visitor = client();
  assert.equal((await visitor('POST', '/auth/login', { email: 'alice@example.com', password: 'nope-nope' })).status, 401);
  const ok = await visitor('POST', '/auth/login', { email: 'ALICE@example.com', password: 'correct-horse' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.password_hash, undefined);
  await visitor('POST', '/auth/logout');
  assert.equal((await visitor('GET', '/auth/me')).status, 401);
});

test('repeated wrong passwords lock that account only', async () => {
  const guesser = client();
  const guess = (email) => guesser('POST', '/auth/login', { email, password: 'wrong-guess' });
  const statuses = [];
  for (let i = 0; i < 21; i++) statuses.push((await guess('nobody@example.com')).status);
  assert.equal(statuses[19], 401);
  assert.equal(statuses[20], 429);
  assert.equal((await guess('someone-else@example.com')).status, 401);
});

test('an email can only register once', async () => {
  const res = await client()('POST', '/auth/register', { name: 'A', email: 'alice@example.com', password: 'another-pass' });
  assert.equal(res.status, 409);
  assert.ok(res.body.fields.email);
});

test('transactions can be created, read, updated and deleted', async () => {
  const made = await alice('POST', '/transactions', entry());
  assert.equal(made.status, 201);
  const path = `/transactions/${made.body.id}`;
  assert.equal((await alice('GET', path)).body.amount, 250.5);
  assert.equal((await alice('GET', path)).body.occurred_on, '2025-03-10');
  assert.equal((await alice('PUT', path, entry({ amount: 300 }))).body.amount, 300);
  assert.equal((await alice('DELETE', path)).status, 204);
  assert.equal((await alice('GET', path)).status, 404);
});

test('bad input is explained field by field', async () => {
  const res = await alice('POST', '/transactions', entry({ amount: -5, occurred_on: '2025-02-31' }));
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.fields).sort(), ['amount', 'occurred_on']);
  assert.equal((await alice('POST', '/transactions', entry({ occurred_on: '2999-01-01' }))).status, 400);
});

test('an expense cannot use an income category', async () => {
  assert.equal((await alice('POST', '/transactions', entry({ category_id: salary.id }))).status, 400);
});

test("one user cannot touch another user's records", async () => {
  const { body: tx } = await alice('POST', '/transactions', entry());
  assert.equal((await bob('GET', `/transactions/${tx.id}`)).status, 404);
  assert.equal((await bob('DELETE', `/transactions/${tx.id}`)).status, 404);
  assert.equal((await bob('PATCH', `/wallets/${bank.id}`, { name: 'Mine now' })).status, 404);
  assert.equal((await bob('POST', '/transactions', entry())).status, 400);
  assert.equal((await bob('GET', '/transactions')).body.total, 0);
  await alice('DELETE', `/transactions/${tx.id}`);
});

test('balances, transfers and reports agree', async () => {
  await alice('PATCH', `/wallets/${bank.id}`, { opening_balance: 1000 });
  await alice('POST', '/transactions', entry({ kind: 'income', category_id: salary.id, amount: 5000, occurred_on: '2025-04-01' }));
  await alice('POST', '/transactions', entry({ amount: 0.1, occurred_on: '2025-04-02' }));
  await alice('POST', '/transactions', entry({ amount: 0.2, occurred_on: '2025-04-02' }));
  await alice('POST', '/transfers', { from_wallet_id: bank.id, to_wallet_id: cash.id, amount: 700, occurred_on: '2025-04-03' });

  const wallets = (await alice('GET', '/wallets')).body;
  assert.equal(wallets.find((w) => w.id === bank.id).balance, 5299.7);
  assert.equal(wallets.find((w) => w.id === cash.id).balance, 700);

  const range = 'from=2025-03-31&to=2025-04-03';
  const series = (await alice('GET', `/reports/balance?${range}`)).body;
  assert.deepEqual(series.map((d) => d.balance), [1000, 6000, 5999.7, 5999.7]);

  const summary = (await alice('GET', `/reports/summary?${range}`)).body;
  assert.equal(summary.income, 5000);
  assert.equal(summary.expense, 0.3);

  const flow = (await alice('GET', '/reports/cashflow?to=2025-04-30&months=2')).body;
  assert.deepEqual(flow, [{ month: '2025-03', income: 0, expense: 0 }, { month: '2025-04', income: 5000, expense: 0.3 }]);

  const byCategory = (await alice('GET', `/reports/categories?${range}`)).body;
  assert.equal(byCategory[0].name, 'Food');
  assert.equal(byCategory[0].count, 2);
});

test('totals convert every wallet to the main currency', async () => {
  const eve = client();
  await eve('POST', '/auth/register', { name: 'Eve', email: 'eve@example.com', password: 'long-enough-1' });
  const [home] = (await eve('GET', '/wallets')).body;
  const usd = (await eve('POST', '/wallets', { name: 'Dollars', type: 'bank', currency: 'USD', opening_balance: 10 })).body;
  assert.equal((await eve('POST', '/wallets', { name: 'X', type: 'bank', currency: 'ZZZ' })).status, 400);

  // Built-in rate: 1 USD = 88 INR.
  const freelance = (await eve('GET', '/categories')).body.find((c) => c.name === 'Freelance');
  await eve('POST', '/transactions', entry({ kind: 'income', amount: 100, wallet_id: usd.id, category_id: freelance.id }));
  const missing = await eve('POST', '/transfers', { from_wallet_id: usd.id, to_wallet_id: home.id, amount: 50, occurred_on: '2025-03-11' });
  assert.ok(missing.body.fields.received);
  const moved = await eve('POST', '/transfers', { from_wallet_id: usd.id, to_wallet_id: home.id, amount: 50, received: 4350, occurred_on: '2025-03-11' });
  assert.equal(moved.status, 201);

  const wallets = (await eve('GET', '/wallets')).body;
  assert.equal(wallets.find((w) => w.id === usd.id).balance, 60);
  assert.equal(wallets.find((w) => w.id === usd.id).base_balance, 5280);

  const series = (await eve('GET', '/reports/balance?from=2025-03-09&to=2025-03-11')).body;
  assert.deepEqual(series.map((d) => d.balance), [880, 9680, 9630]);
  assert.equal((await eve('GET', '/reports/summary?from=2025-03-01&to=2025-03-31')).body.income, 8800);

  await eve('PATCH', '/auth/me', { income_goal: 8800 });
  assert.equal((await eve('PATCH', '/auth/me', { currency: 'USD' })).body.income_goal, 100);
  assert.equal((await eve('GET', '/reports/summary?from=2025-03-01&to=2025-03-31')).body.income, 100);
});

test('new exchange rates are saved, and bad answers are ignored', async () => {
  const { updateRates } = await import('../src/lib/rates.js');
  let answer = { base: 'USD', date: '2026-01-02', rates: { INR: 90, EUR: 0.9, GBP: 0.8, CAD: 1.4 } };
  const stub = createServer((req, res) => res.setHeader('content-type', 'application/json').end(JSON.stringify(answer)));
  await new Promise((resolve) => stub.listen(0, resolve));
  const url = `http://localhost:${stub.address().port}/`;
  assert.equal(await updateRates(url), '2026-01-02');
  answer = { base: 'USD', date: '2026-01-03', rates: { INR: 0 } };
  await assert.rejects(updateRates(url));
  stub.close();
  const { body } = await alice('GET', '/rates');
  assert.equal(body.date, '2026-01-02');
  assert.equal(body.rates.USD, 90);
});

test('a wallet with records cannot be deleted', async () => {
  assert.equal((await alice('DELETE', `/wallets/${bank.id}`)).status, 409);
});

test('goals cannot go below zero', async () => {
  const { body: goal } = await alice('POST', '/goals', { name: 'Laptop', target_amount: 60000 });
  assert.equal((await alice('POST', `/goals/${goal.id}/contributions`, { amount: 500 })).body.saved_amount, 500);
  assert.equal((await alice('POST', `/goals/${goal.id}/contributions`, { amount: -501 })).status, 400);
});

test('search treats % literally and CSV neutralises formulas', async () => {
  await alice('POST', '/transactions', entry({ note: '=1+1 "quoted"' }));
  assert.equal((await alice('GET', '/transactions?q=%25')).body.total, 0);
  const csv = await alice('GET', '/transactions/export.csv?q=quoted');
  assert.match(csv.body, /"'=1\+1 ""quoted"""/);
});
