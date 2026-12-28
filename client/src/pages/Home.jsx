import { Link } from 'react-router-dom';
import { SparkLine } from '../charts/Sparks.jsx';
import { useApi, useData } from '../data.jsx';
import { useDialogs } from '../forms/dialogs.jsx';
import { fullDate, money, monthStart, shortDate, signedMoney, today } from '../format.js';
import { Button, Empty, IconButton, Loaded, Meter, Section } from '../ui/basics.jsx';
import { Flag } from '../ui/Flag.jsx';
import { Money } from '../ui/Money.jsx';
import { TransactionRow } from './TransactionRow.jsx';

function Balance({ wallets, goals }) {
  const { user } = useData();
  const open = useDialogs();
  const total = wallets.reduce((sum, w) => sum + w.base_balance, 0);
  const setAside = goals.reduce((sum, g) => sum + g.saved_amount, 0);
  return (
    <section className="balance">
      <h1>Total balance</h1>
      <div className="balance-line">
        <p className="balance-total"><Money amount={total} currency={user.currency} /></p>
        <span className="currency-tag"><Flag currency={user.currency} size={30} />{user.currency}</span>
      </div>
      <div className="balance-line">
        <p className="pill">In goals: <strong>{money(setAside, user.currency)}</strong></p>
        <IconButton icon="transfer" label="Move money between wallets" onClick={() => open('transfer')} />
      </div>
      <ul className="pocket" aria-label="Your wallets" tabIndex={0}>
        {wallets.map((w) => (
          <li key={w.id} className="pocket-card" data-type={w.type}>
            <span className="pocket-digits">{w.last4 ? <><span aria-hidden="true">••••</span> {w.last4}</> : w.name}</span>
            <span><Money amount={w.balance} currency={w.currency} /></span>
          </li>
        ))}
      </ul>
      <div className="quick-actions">
        <Button icon="income" onClick={() => open('transaction', { kind: 'income' })}>Add income</Button>
        <Button icon="expense" onClick={() => open('transaction', { kind: 'expense' })}>Add expense</Button>
      </div>
    </section>
  );
}

function Goals({ goals, months }) {
  const { user } = useData();
  const open = useDialogs();
  const saved = months.map((m) => m.income - m.expense);
  return (
    <Section title="Goals" className="goals" action={<IconButton icon="plus" label="Add goal" tone="accent" onClick={() => open('goal')} />}>
      <div className="goal-trend">
        <p><span className="muted">Kept this month</span><strong>{signedMoney(saved.at(-1), user.currency)}</strong></p>
        <SparkLine values={saved} />
      </div>
      {goals.length === 0 && <Empty title="No goals yet" action={<Button onClick={() => open('goal')}>Add a goal</Button>}>Pick something to save for and track how close you are.</Empty>}
      <ul className="goal-list">
        {goals.map((goal) => (
          <li key={goal.id}>
            <Meter label={goal.name} value={goal.saved_amount} max={goal.target_amount} tone="accent"
              text={<><strong>{money(goal.saved_amount, user.currency)}</strong> / {money(goal.target_amount, user.currency)}</>} />
            <div className="goal-foot">
              <span className="muted">{goal.saved_amount >= goal.target_amount ? 'Reached' : goal.target_date ? `By ${fullDate(goal.target_date)}` : 'No deadline'}</span>
              <button type="button" className="link" onClick={() => open('contribute', { goal })} aria-label={`Set money aside for ${goal.name}`}>Set aside</button>
              <button type="button" className="link" onClick={() => open('goal', { goal })} aria-label={`Edit ${goal.name}`}>Edit</button>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function CashFlow({ month, categories, spending }) {
  const { user } = useData();
  const limited = categories.filter((c) => c.monthly_budget);
  const budget = limited.reduce((sum, c) => sum + c.monthly_budget, 0);
  // Only spending in categories that have a budget counts towards the budget.
  const used = spending.filter((s) => s.monthly_budget).reduce((sum, s) => sum + s.total, 0);
  const amount = (value, limit) => <><strong>{money(value, user.currency)}</strong>{limit ? ` / ${money(limit, user.currency)}` : ''}</>;
  return (
    <Section title="Cash flow this month">
      <Meter label="Income" value={month.income} max={user.income_goal ?? month.income} text={amount(month.income, user.income_goal)} />
      {budget > 0 && <Meter label="Budgets used" value={used} max={budget} tone={used > budget ? 'bad' : 'spend'} text={amount(used, budget)} />}
      <p className="muted small">
        Total spending is {money(month.expense, user.currency)}.
        {used > budget && budget > 0 && ` You are ${money(used - budget, user.currency)} over your budgets.`}
        {(!user.income_goal || !budget) && <> Set an income goal and budgets in <Link className="link" to="/settings">Settings</Link>.</>}
      </p>
    </Section>
  );
}

export function Home() {
  const open = useDialogs();
  const wallets = useApi('/wallets');
  const goals = useApi('/goals');
  const months = useApi(`/reports/cashflow?months=6&to=${today()}`);
  const categories = useApi('/categories');
  const spending = useApi(`/reports/categories?from=${monthStart()}&to=${today()}`);
  const recent = useApi(`/transactions?limit=6&to=${today()}`);

  return (
    <div className="page home">
      <Loaded from={[wallets, goals]} height={400}>{(w, g) => <Balance wallets={w} goals={g} />}</Loaded>
      <Section title="Recent activity" action={<Link className="link" to="/activity">See all</Link>}>
        <Loaded from={recent} height={400}>
          {({ items }) => items.length === 0
            ? <Empty title="Nothing here yet" action={<Button onClick={() => open('transaction')}>Add your first transaction</Button>}>Income and expenses you add will show up here.</Empty>
            : <ul className="rows">{items.map((t) => <TransactionRow key={t.id} item={t} detail={`${shortDate(t.occurred_on)}, ${t.category}`} onOpen={() => open('transaction', { transaction: t })} />)}</ul>}
        </Loaded>
      </Section>
      <Loaded from={[months, categories, spending]} height={200}>{(m, c, s) => <CashFlow month={m.at(-1)} categories={c} spending={s} />}</Loaded>
      <Loaded from={[goals, months]} height={420}>{(g, m) => <Goals goals={g} months={m} />}</Loaded>
    </div>
  );
}
