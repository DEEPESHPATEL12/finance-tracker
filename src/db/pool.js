import pg from 'pg';
import { config } from '../config.js';

// Keep DATE as 'YYYY-MM-DD' text; a JS Date would shift it across time zones.
pg.types.setTypeParser(1082, (value) => value);
// NUMERIC arrives as text. All sums happen in SQL, so numbers are fine for JSON.
pg.types.setTypeParser(1700, parseFloat);

export const pool = new pg.Pool({ connectionString: config.databaseUrl });
pool.on('error', (err) => console.error('Idle database connection failed:', err.message));

export const query = (text, params) => pool.query(text, params);

/** Runs `work` in one database transaction: everything is saved, or nothing is. */
export async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/** Builds "a = $1, b = $2" from validated values. Keys come from our own schemas, never from the request. */
export function setClause(values) {
  const keys = Object.keys(values);
  return {
    sql: keys.map((key, i) => `${key} = $${i + 1}`).join(', '),
    params: Object.values(values),
    next: keys.length + 1,
  };
}
