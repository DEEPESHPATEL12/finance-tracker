// One stroke style for the whole app: 24px grid, 1.6px round lines.
const PATHS = {
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20c.8-3.6 3.7-5.5 7.5-5.5s6.7 1.9 7.5 5.5" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  home: <path d="M4 11.5 12 4.5l8 7V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />,
  chart: <><path d="M4 4v16h16" /><path d="m8 15 3.5-4.5 3 2.5L19 7.5" /></>,
  wallet: <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H17v3" /><path d="M4 7.5V17a2.5 2.5 0 0 0 2.5 2.5H19a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1H5" /><path d="M16.5 13.7h.01" /></>,
  list: <path d="M8.5 6.5H20M8.5 12H20M8.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  income: <><path d="M9.5 7.5h5M10 7.5 8.5 4.5h7L14 7.5" /><path d="M10 7.5c-3 2-5 4.8-5 7.7C5 18.3 7 20 12 20s7-1.7 7-4.8c0-2.9-2-5.7-5-7.7" /><path d="M12 11.5v5M9.5 14h5" /></>,
  expense: <path d="M7 17 17 7M8.5 7H17v8.5" />,
  transfer: <path d="M4 8.5h15M15.5 5 19 8.5 15.5 12M20 15.5H5M8.5 12 5 15.5 8.5 19" />,
  down: <path d="M12 5v14M6.5 13.5 12 19l5.5-5.5" />,
  up: <path d="M12 19V5M6.5 10.5 12 5l5.5 5.5" />,
  edit: <path d="M5 19h3L18.5 8.5l-3-3L5 16zM13.5 7.5l3 3" />,
  download: <path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 19.5h14" />,
  trash: <path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7" />,
  save: <><circle cx="12" cy="12" r="7.5" /><circle cx="12" cy="12" r="3" /></>,
  calendar: <><rect x="4.5" y="6" width="15" height="13.5" rx="2" /><path d="M4.5 10.5h15M8.5 4v4M15.5 4v4" /></>,
  bank: <path d="M4 9.5 12 5l8 4.5zM6 9.5V17M10 9.5V17M14 9.5V17M18 9.5V17M4 19.5h16" />,
  cash: <><rect x="3.5" y="7" width="17" height="10.5" rx="1.5" /><circle cx="12" cy="12.25" r="2.3" /></>,
  card: <><rect x="3.5" y="6" width="17" height="12.5" rx="2" /><path d="M3.5 10.5h17M7 15h3" /></>,
  upi: <path d="m9 5 5 7-5 7M14 5l5 7-5 7" />,
  savings: <path d="M12 20V11M12 11c0-3.5-2.5-5.5-6.5-5.5C5.5 9 8 11 12 11zM12 13.5c0-2.8 2.2-4.5 6-4.5 0 3-2.2 4.5-6 4.5z" />,
  logout: <path d="M14 5H6v14h8M11 12h9M16.5 8.5 20 12l-3.5 3.5" />,
  alert: <path d="M12 4.5 20.5 19h-17zM12 10v4M12 16.5h.01" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
};

/** Decorative by default. Give the button around it an accessible name. */
export function Icon({ name, size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
