import { moneyFormat } from '../format.js';

/** An amount with its decimals dimmed, as in the theme. */
export function Money({ amount, currency, sign = false }) {
  const parts = moneyFormat(currency, sign ? { signDisplay: 'exceptZero' } : {}).formatToParts(amount);
  const split = parts.findIndex((p) => p.type === 'decimal');
  const join = (list) => list.map((p) => p.value).join('');
  return (
    <span className="money">
      {join(split < 0 ? parts : parts.slice(0, split))}
      {split >= 0 && <span className="money-decimals">{join(parts.slice(split))}</span>}
    </span>
  );
}
