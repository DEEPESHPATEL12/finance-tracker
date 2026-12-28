import { query, setClause } from '../db/pool.js';
import { HttpError } from './errors.js';
import { check, id } from './validate.js';

/*
 * Reading, updating and deleting one row works the same for every table, and
 * always filters by user_id so nobody can reach another person's records.
 * `table` and `columns` are constants from the route files, never user input.
 */
export function ownedRows(table, columns) {
  const missing = () => new HttpError(404, 'Not found.');
  const rowId = (req) => {
    try { return id(req.params.id); } catch { throw missing(); }
  };
  const first = ({ rows }) => {
    if (!rows[0]) throw missing();
    return rows[0];
  };

  return {
    async create(req, values) {
      const all = { ...values, user_id: req.userId };
      const keys = Object.keys(all);
      return first(await query(
        `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING ${columns}`,
        Object.values(all)
      ));
    },
    async get(req) {
      return first(await query(`SELECT ${columns} FROM ${table} WHERE id = $1 AND user_id = $2`, [rowId(req), req.userId]));
    },
    async update(req, rules, options) {
      const target = rowId(req);
      const set = setClause(check(req.body, rules, options));
      return first(await query(
        `UPDATE ${table} SET ${set.sql} WHERE id = $${set.next} AND user_id = $${set.next + 1} RETURNING ${columns}`,
        [...set.params, target, req.userId]
      ));
    },
    async remove(req) {
      first(await query(`DELETE FROM ${table} WHERE id = $1 AND user_id = $2 RETURNING id`, [rowId(req), req.userId]));
    },
  };
}
