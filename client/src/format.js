const LOCALE = { INR: 'en-IN', USD: 'en-US', EUR: 'en-IE', GBP: 'en-GB', CAD: 'en-CA' };
export const CURRENCY_NAMES = {
  INR: 'Indian rupee', USD: 'US dollar', EUR: 'Euro', GBP: 'British pound', CAD: 'Canadian dollar',
};

const cache = new Map();
export function moneyFormat(currency, options = {}) {
  const key = currency + JSON.stringify(options);
  if (!cache.has(key)) {
    cache.set(key, new Intl.NumberFormat(LOCALE[currency], {
      style: 'currency', currency, currencyDisplay: 'narrowSymbol', ...options,
    }));
  }
  return cache.get(key);
}

/** Whole amounts drop their ".00", which keeps lists and labels short. */
export const money = (amount, currency, options) =>
  moneyFormat(currency, { ...(Number.isInteger(amount) && { minimumFractionDigits: 0 }), ...options }).format(amount);
export const signedMoney = (amount, currency) => money(amount, currency, { signDisplay: 'exceptZero' });
export const compactMoney = (amount, currency) =>
  money(amount, currency, { notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 });

/** Dates travel as 'YYYY-MM-DD'. They are always read as local days, never as UTC. */
export function toDay(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
export function fromDay(day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export const today = () => toDay(new Date());
export function daysAgo(count) {
  const now = new Date();
  return toDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - count));
}
export const monthStart = () => `${today().slice(0, 7)}-01`;

const dateFormat = (options) => {
  const format = new Intl.DateTimeFormat('en-IN', options);
  return (day) => format.format(fromDay(day));
};
export const shortDate = dateFormat({ day: 'numeric', month: 'short' });
export const longDate = dateFormat({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fullDate = dateFormat({ day: 'numeric', month: 'short', year: 'numeric' });
const shortMonth = dateFormat({ month: 'short' });
const longMonth = dateFormat({ month: 'long', year: 'numeric' });
export const monthLabel = (month) => shortMonth(`${month}-01`);
export const monthName = (month) => longMonth(`${month}-01`);

export function relativeDay(day) {
  if (day === today()) return 'Today';
  if (day === daysAgo(1)) return 'Yesterday';
  return longDate(day);
}

/** Change against an earlier value, as text. Null when there is nothing to compare with. */
export function percentChange(now, before) {
  if (!before) return null;
  const change = Math.round(((now - before) / Math.abs(before)) * 100);
  return `${change > 0 ? '+' : change < 0 ? '\u2212' : ''}${Math.abs(change)}%`;
}
