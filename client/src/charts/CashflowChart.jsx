import { useEffect, useRef } from 'react';
import { compactMoney, money, monthLabel, monthName } from '../format.js';
import { Chart, theme } from './setup.js';

export function CashflowChart({ months, currency }) {
  const canvas = useRef(null);
  useEffect(() => {
    const bar = (label, key, color) => ({
      label, data: months.map((m) => m[key]), backgroundColor: color, hoverBackgroundColor: color,
      borderRadius: 4, maxBarThickness: 26, categoryPercentage: 0.42, barPercentage: 0.9,
    });
    const chart = new Chart(canvas.current, {
      type: 'bar',
      data: { labels: months.map((m) => monthLabel(m.month)), datasets: [bar('Income', 'income', theme.purple), bar('Expenses', 'expense', theme.orange)] },
      options: {
        interaction: { mode: 'index', intersect: false },
        scales: {
          x: { grid: { display: false }, border: { color: theme.line } },
          y: { beginAtZero: true, grid: { color: theme.line }, border: { display: false }, ticks: { maxTicksLimit: 5, callback: (v) => compactMoney(v, currency) } },
        },
        plugins: {
          tooltip: { callbacks: { title: ([item]) => monthName(months[item.dataIndex].month), label: (item) => ` ${money(item.raw, currency)}  ${item.dataset.label}` } },
        },
      },
    });
    return () => chart.destroy();
  }, [months, currency]);

  return (
    <>
      <ul className="legend">
        <li><i data-series="income" />Income</li>
        <li><i data-series="expense" />Expenses</li>
      </ul>
      <div className="cashflow-plot"><canvas ref={canvas} role="img" aria-label="Bar chart of income and expenses by month. The same numbers are in the table below." /></div>
      <details className="table-view">
        <summary>View as a table</summary>
        <table>
          <thead><tr><th scope="col">Month</th><th scope="col">Income</th><th scope="col">Expenses</th></tr></thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month}><th scope="row">{monthName(m.month)}</th><td>{money(m.income, currency)}</td><td>{money(m.expense, currency)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
