import { config } from '../config.js';
import { inTransaction } from '../db/pool.js';
import { CURRENCIES } from './currencies.js';

const TWELVE_HOURS = 12 * 60 * 60 * 1000;

/** Fetches the latest central bank rates. If anything looks wrong, the saved rates stay as they are. */
export async function updateRates(url = config.ratesUrl) {
  const target = new URL(url);
  target.searchParams.set('base', 'USD');
  target.searchParams.set('symbols', CURRENCIES.filter((c) => c !== 'USD').join(','));
  const res = await fetch(target, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`the rate service answered ${res.status}`);
  const { date, rates } = await res.json();
  const latest = { ...rates, USD: 1 };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !CURRENCIES.every((c) => Number.isFinite(latest[c]) && latest[c] > 0)) {
    throw new Error('the rate service sent an unexpected answer');
  }
  await inTransaction(async (client) => {
    for (const currency of CURRENCIES) {
      await client.query('UPDATE exchange_rates SET per_usd = $1, rate_date = $2 WHERE currency = $3', [latest[currency], date, currency]);
    }
  });
  return date;
}

export function keepRatesFresh() {
  const run = () =>
    updateRates().then(
      (date) => console.log(`Exchange rates updated (${date}).`),
      (err) => console.warn(`Exchange rates not updated, using the saved ones: ${err.message}`)
    );
  run();
  return setInterval(run, TWELVE_HOURS).unref();
}
