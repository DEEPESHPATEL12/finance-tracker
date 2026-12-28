// Creates the database if it does not exist, then its tables. Safe to run on every start.
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { config } from '../config.js';

const DATABASE_MISSING = '3D000';

async function connect(connectionString) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  return client;
}

async function createDatabase() {
  const url = new URL(config.databaseUrl);
  const name = decodeURIComponent(url.pathname.slice(1));
  url.pathname = '/postgres';
  const admin = await connect(url.href);
  await admin.query(`CREATE DATABASE ${pg.escapeIdentifier(name)}`);
  await admin.end();
  console.log(`Created database "${name}".`);
}

let client;
try {
  client = await connect(config.databaseUrl);
} catch (err) {
  if (err.code !== DATABASE_MISSING) throw err;
  await createDatabase();
  client = await connect(config.databaseUrl);
}
await client.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
await client.end();
console.log('Tables are ready.');
