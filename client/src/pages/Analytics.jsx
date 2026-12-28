import { useState } from 'react';
import { BalanceChart } from '../charts/BalanceChart.jsx';
import { CashflowChart } from '../charts/CashflowChart.jsx';
import { useApi, useData } from '../data.jsx';
import { useDialogs } from '../forms/dialogs.jsx';
import { daysAgo, money, monthStart, percentChange, signedMoney, today } from '../format.js';
import { Button, Empty, Loaded, Meter, Section } from '../ui/basics.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Money } from '../ui/Money.jsx';

const RANGES = [[7, '1 week'], [30, '1 month'], [90, '3 months'], [180, '6 months'], [365, '1 year']];

function Tile({ icon, label, amount, change, tone }) {
  const { user } = useData();
  return (
    <div className="tile" data-tone={tone}>
      <div className="tile-top"><Icon name={icon} />{change && <span>{change}</span>}</div>
      <h3>{label}</h3>
      <p><Money amount={amount} currency={user.currency} /></p>
    </div>
  );
}

function Overview({ summary }) {
  const { income, expense, previous, days } = summary;
  const kept = income - expense;
  return (
    <>
      <div className="tiles">
        <Tile icon="down" label="Income" tone="income" amount={income} change={percentChange(income, previous.income)} />
        <Tile icon="up" label="Expenses" tone="expense" amount={expense} change={percentChange(expense, previous.expense)} />
        <Tile icon="save" label="Kept" amount={kept} change={percentChange(kept, previous.income - previous.expense)} />
        <Tile icon="calendar" label="Spent per day" amount={expense / days} />
      </div>
      <p className="muted small">Percentages compare with the {days} days before.</p>
    </>
  );
}

function Breakdown({ categories }) {
  const { user } = useData();
  if (!categories.length) return <Empty title="No spending in this period">Choose a longer period, or add an expense.</Empty>;
  const total = categories.reduce((sum, c) => sum + c.total, 0);
  return (
    <ul className="breakdown">
      {categories.map((c) => (
        <li key={c.id}>
          <div><span>{c.name}</span><span><strong>{money(c.total, user.currency)}</strong> <span className="muted">{Math.round((c.total / total) * 100)}%</span></span></div>
          <div className="breakdown-bar" style={{ width: `${(c.total / categories[0].total) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}

function Budgets({ categories, spending }) {
  const { user } = useData();
  const open = useDialogs();
  const budgets = categories.filter((c) => c.monthly_budget);
  if (!budgets.length) return <Empty title="No budgets yet" action={<Button onClick={() => open('category')}>Add a category with a budget</Button>}>You can also set a budget on any existing category in Settings.</Empty>;
  return (
    <ul className="budget-list">
      {budgets.map((c) => {
        const spent = spending.find((s) => s.id === c.id)?.total ?? 0;
        const left = c.monthly_budget - spent;
        return (
          <li key={c.id}>
            <Meter label={c.name} value={spent} max={c.monthly_budget} tone={left < 0 ? 'bad' : 'spend'}
              text={<><strong>{money(spent, user.currency)}</strong> / {money(c.monthly_budget, user.currency)}</>} />
            <p className={left < 0 ? 'bad-text small' : 'muted small'}>
              {left < 0 && <Icon name="alert" size={15} />}{left < 0 ? `${money(-left, user.currency)} over` : `${money(left, user.currency)} left`}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export default function Analytics() {
  const { user } = useData();
  const [days, setDays] = useState(90);
  const range = `from=${daysAgo(days - 1)}&to=${today()}`;
  const balance = useApi(`/reports/balance?${range}`);
  const summary = useApi(`/reports/summary?${range}`);
  const spending = useApi(`/reports/categories?${range}`);
  const months = useApi(`/reports/cashflow?months=6&to=${today()}`);
  const categories = useApi('/categories');
  const thisMonth = useApi(`/reports/categories?from=${monthStart()}&to=${today()}`);

  return (
    <div className="page analytics">
      <h1 className="sr-only">Analytics</h1>
      <Loaded from={balance} height={470}>
        {(series) => {
          const now = series.at(-1).balance;
          const change = now - series[0].balance;
          const percent = percentChange(now, series[0].balance);
          return (
            <section>
              <h2 className="chart-label">Total balance</h2>
              <p className="chart-total"><Money amount={now} currency={user.currency} /></p>
              <p className="chart-change">{signedMoney(change, user.currency)} {percent && <span data-tone={change < 0 ? 'bad' : 'good'}>({percent})</span>}</p>
              <BalanceChart series={series} currency={user.currency} />
            </section>
          );
        }}
      </Loaded>
      <div className="ranges" role="group" aria-label="Period">
        {RANGES.map(([value, label]) => <button key={value} type="button" className="chip" aria-pressed={days === value} onClick={() => setDays(value)}>{label}</button>)}
      </div>
      <Section title="Overview" className="marked"><Loaded from={summary} height={190}>{(s) => <Overview summary={s} />}</Loaded></Section>
      <div className="split">
        <Section title="Where it went"><Loaded from={spending} height={320}>{(c) => <Breakdown categories={c} />}</Loaded></Section>
        <Section title="Budgets this month"><Loaded from={[categories, thisMonth]} height={320}>{(c, s) => <Budgets categories={c} spending={s} />}</Loaded></Section>
      </div>
      <Section title="Last 6 months"><Loaded from={months} height={330}>{(m) => <CashflowChart months={m} currency={user.currency} />}</Loaded></Section>
    </div>
  );
}
