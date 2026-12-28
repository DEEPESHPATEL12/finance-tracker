// Creates the database if it does not exist, then its tables.
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { config } from '../config.js';

const url = new URL(config.databaseUrl);
const dbName = decodeURIComponent(url.pathname.slice(1));

const adminUrl = new URL(url);
adminUrl.pathname = '/postgres';
const admin = new pg.Client({ connectionString: adminUrl.href });
await admin.connect();
const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
if (!rowCount) {
  await admin.query(`CREATE DATABASE ${pg.escapeIdentifier(dbName)}`);
  console.log(`Created database "${dbName}".`);
}
await admin.end();

const client = new pg.Client({ connectionString: config.databaseUrl });
await client.connect();
await client.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
await client.end();
console.log('Tables are ready.');
