import { HttpError } from './errors.js';

/*
 * A rule takes a raw value and returns the cleaned one, or throws an Error whose
 * message is shown next to that field. `check` runs a set of rules and reports
 * every problem at once.
 */
const fail = (message) => { throw new Error(message); };
const DAY_MS = 86_400_000;

export const text = ({ max, min = 1 }) => (value) => {
  if (typeof value !== 'string') fail('Enter some text.');
  const clean = value.trim();
  if (clean.length < min) fail(min === 1 ? 'This is required.' : `Use at least ${min} characters.`);
  if (clean.length > max) fail(`Use ${max} characters or fewer.`);
  return clean;
};

export const money = ({ min = 0.01, max = 999_999_999 } = {}) => (value) => {
  const number = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isFinite(number)) fail('Enter an amount.');
  if (number < min) fail(min > 0 ? 'Enter an amount above zero.' : `Enter ${min} or more.`);
  if (number > max) fail('That amount is too large.');
  return Math.round(number * 100) / 100;
};

export const oneOf = (options) => (value) =>
  options.includes(value) ? value : fail(`Choose one of: ${options.join(', ')}.`);

export const id = (value) =>
  /^[1-9]\d{0,8}$/.test(String(value)) ? Number(value) : fail('Choose an option.');

export const integer = ({ min, max }) => (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max ? number : fail(`Use a whole number from ${min} to ${max}.`);
};

export const date = ({ allowFuture = false } = {}) => (value) => {
  const valid = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && value >= '1970-01-01'
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  if (!valid) fail('Enter a valid date.');
  // One day of slack: "today" for the user may already be tomorrow for the server.
  if (!allowFuture && Date.parse(value) > Date.now() + DAY_MS) fail('The date cannot be in the future.');
  return value;
};

export const email = (value) => {
  const clean = text({ max: 254 })(value).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) ? clean : fail('Enter a valid email address.');
};

export const last4 = (value) => (/^\d{4}$/.test(value) ? value : fail('Enter the last 4 digits only.'));

/** Allows the field to be left empty. Saved as NULL unless another value is given. */
export const optional = (rule, empty = null) => (value) =>
  value === undefined || value === null || value === '' ? empty : rule(value);

/** With `partial`, fields the client did not send are skipped (used by PATCH). */
export function check(input, rules, { partial = false } = {}) {
  const source = input ?? {};
  const values = {};
  const fields = {};
  for (const [name, rule] of Object.entries(rules)) {
    if (partial && source[name] === undefined) continue;
    try {
      values[name] = rule(source[name]);
    } catch (err) {
      fields[name] = err.message;
    }
  }
  if (Object.keys(fields).length) throw new HttpError(400, 'Check the highlighted fields.', fields);
  if (partial && !Object.keys(values).length) throw new HttpError(400, 'Nothing to update.');
  return values;
}

export function dateRange(input) {
  const range = check(input, { from: date({ allowFuture: true }), to: date({ allowFuture: true }) });
  const days = (Date.parse(range.to) - Date.parse(range.from)) / DAY_MS + 1;
  if (days < 1) throw new HttpError(400, 'The start date must be before the end date.');
  if (days > 731) throw new HttpError(400, 'Choose a range of two years or less.');
  return { ...range, days };
}
