import { api } from '../api.js';
import { useApi, useData } from '../data.jsx';
import { useDialogs } from '../forms/dialogs.jsx';
import { FormMessage } from '../forms/FormParts.jsx';
import { useForm } from '../forms/useForm.js';
import { CURRENCY_NAMES, money } from '../format.js';
import { Button, IconButton, Loaded, Section } from '../ui/basics.jsx';
import { Field } from '../ui/Field.jsx';
import { useToast } from '../ui/Toasts.jsx';

function Profile() {
  const { user, setUser, refresh } = useData();
  const toast = useToast();
  const form = useForm({ name: user.name, currency: user.currency, income_goal: user.income_goal ?? '' });
  const send = async ({ name, currency, income_goal }) => {
    // The goal is in the old currency, so a currency change is saved first and the server converts it.
    const changedGoal = String(income_goal) !== String(user.income_goal ?? '');
    const updated = await api('PATCH', '/auth/me', { name, currency, ...(changedGoal && currency === user.currency && { income_goal }) });
    setUser(updated);
    form.set('income_goal', updated.income_goal ?? '');
    refresh();
    toast('Changes saved');
  };
  const converting = form.values.currency !== user.currency;
  return (
    <form onSubmit={form.submit(send)}>
      <Field label="Name" required maxLength={80} autoComplete="name" {...form.bind('name')} />
      <Field label="Main currency" as="select" {...form.bind('currency')}
        hint={converting ? 'Your goals and budgets will be converted at the current rate.' : 'Totals, goals and budgets are shown in this.'}>
        {Object.entries(CURRENCY_NAMES).map(([code, name]) => <option key={code} value={code}>{`${code}, ${name}`}</option>)}
      </Field>
      <Field label="Monthly income goal (optional)" type="number" inputMode="decimal" min="0.01" step="0.01" disabled={converting} {...form.bind('income_goal')} />
      <FormMessage form={form} />
      <Button variant="primary" type="submit" busy={form.busy}>Save changes</Button>
    </form>
  );
}

export function Settings() {
  const { user, setUser } = useData();
  const open = useDialogs();
  const toast = useToast();
  const categories = useApi('/categories');
  const logOut = () => api('POST', '/auth/logout').then(() => setUser(null), (err) => toast(err.message, 'bad'));

  return (
    <div className="page settings">
      <h1>Settings</h1>
      <div className="split">
        <Section title="Profile">
          <Profile />
          <div className="log-out"><p className="muted">Logged in as {user.email}</p><Button icon="logout" onClick={logOut}>Log out</Button></div>
        </Section>
        <Section title="Categories and budgets" action={<IconButton icon="plus" label="Add category" tone="accent" onClick={() => open('category')} />}>
          <Loaded from={categories} height={500}>
            {(list) => [['expense', 'Expenses'], ['income', 'Income']].map(([kind, title]) => (
              <div key={kind} className="category-group">
                <h3>{title}</h3>
                <ul>
                  {list.filter((c) => c.kind === kind).map((c) => (
                    <li key={c.id}><button type="button" className="category" onClick={() => open('category', { category: c })}>
                      <span>{c.name}</span>{kind === 'expense' && <span className="muted">{c.monthly_budget ? `${money(c.monthly_budget, user.currency)} a month` : 'No budget'}</span>}
                    </button></li>
                  ))}
                </ul>
              </div>
            ))}
          </Loaded>
        </Section>
      </div>
    </div>
  );
}
