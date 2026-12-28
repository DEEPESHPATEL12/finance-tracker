import {
  BarController, BarElement, CategoryScale, Chart, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip,
} from 'chart.js';

Chart.register(BarController, BarElement, CategoryScale, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip);

const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Canvas cannot use CSS variables directly, so read the theme once. */
export const theme = {
  purple: token('--series-income'),
  orange: token('--series-expense'),
  accent: token('--accent'),
  text: token('--text'),
  muted: token('--muted'),
  line: token('--line'),
  surface: token('--panel'),
  raised: token('--raised-2'),
};

Chart.defaults.font.family = "'Space Grotesk Variable', sans-serif";
Chart.defaults.font.size = 13;
Chart.defaults.color = theme.muted;
Chart.defaults.maintainAspectRatio = false;
if (matchMedia('(prefers-reduced-motion: reduce)').matches) Chart.defaults.animation = false;
Object.assign(Chart.defaults.plugins.tooltip, {
  backgroundColor: theme.raised, titleColor: theme.muted, bodyColor: theme.text,
  bodyFont: { size: 14, weight: 600 }, titleFont: { weight: 400 },
  padding: 12, cornerRadius: 12, boxWidth: 14, boxHeight: 3, boxPadding: 6,
});

export { Chart };
