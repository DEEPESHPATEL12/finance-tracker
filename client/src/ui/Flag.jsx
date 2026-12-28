import { useId } from 'react';

// Simplified round flags, one per currency.
const FLAGS = {
  INR: <><path fill="#fff" d="M0 0h24v24H0z" /><path fill="#f49c3b" d="M0 0h24v8H0z" /><path fill="#2a8a3e" d="M0 16h24v8H0z" /><circle cx="12" cy="12" r="2.7" fill="none" stroke="#1f3a93" strokeWidth="1" /></>,
  USD: <><path fill="#f4f0f0" d="M0 0h24v24H0z" /><path stroke="#c23b45" strokeWidth="2" d="M0 1h24M0 5h24M0 9h24M0 13h24M0 17h24M0 21h24" /><path fill="#2b3f7e" d="M0 0h13v12H0z" /></>,
  EUR: <><path fill="#1d3f9c" d="M0 0h24v24H0z" /><circle cx="12" cy="12" r="6.5" fill="none" stroke="#f3cd3f" strokeWidth="2" strokeDasharray="1.7 1.7" /></>,
  GBP: <><path fill="#20346f" d="M0 0h24v24H0z" /><path stroke="#fff" strokeWidth="4" d="m0 0 24 24M24 0 0 24" /><path stroke="#fff" strokeWidth="7" d="M12 0v24M0 12h24" /><path stroke="#c8313e" strokeWidth="4" d="M12 0v24M0 12h24" /></>,
  CAD: <><path fill="#fff" d="M0 0h24v24H0z" /><path fill="#d22f36" d="M0 0h6v24H0zM18 0h6v24h-6zM12 6.5l1.3 2.2 1.9-.6-.4 3 1.7.6-2.6 2.3.3 1.4-1.7-.3V18h-1v-2.9l-1.7.3.3-1.4-2.6-2.3 1.7-.6-.4-3 1.9.6z" /></>,
};

export function Flag({ currency, size = 24 }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="flag">
      <clipPath id={id}><circle cx="12" cy="12" r="12" /></clipPath>
      <g clipPath={`url(#${id})`}>{FLAGS[currency]}</g>
    </svg>
  );
}
