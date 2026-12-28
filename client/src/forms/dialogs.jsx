import { createContext, useContext, useMemo, useState } from 'react';
import { useApi, useData } from '../data.jsx';
import { CURRENCY_NAMES, money, moneyFormat, today } from '../format.js';
import { Button, Loaded } from '../ui/basics.jsx';
import { Dialog } from '../ui/Dialog.jsx';
import { Field, Segmented } from '../ui/Field.jsx';
import { DeleteButton, FormMessage, useSave } from './FormParts.jsx';
import { useForm } from './useForm.js';

const symbol = (currency) => moneyFormat(currency).formatToParts(0).find((p) => p.type === 'currency').value;
const amountProps = { type: 'number', inputMode: 'decimal', step: '0.01', required: true };
const walletLabel = (w) => `${w.name} (${w.currency})`;
const walletOptions = (wallets) => wallets.map((w) => <option key={w.id} value={w.id}>{walletLabel(w)}</option>);

function TransactionForm({ transaction, kind = 'expense', wallets, categories, onDone }) {
  const form = useForm(transaction ?? { kind, amount: '', category_id: '', wallet_id: wallets[0]?.id ?? '', occurred_on: today(), note: '' });
  const save = useSave(onDone);
  const { values, set, bind } = form;
  const wallet = wallets.find((w) => w.id === Number(values.wallet_id));
  const send = (v) => transaction
    ? save('PUT', `/transactions/${transaction.id}`, v, 'Changes saved')
    : save('POST', '/transactions', v, v.kind === 'income' ? 'Income added' : 'Expense added');

  return (
    <form onSubmit={form.submit(send)}>
      <Segmented legend="Type" name="kind" value={values.kind} options={[['expense', 'Expense'], ['income', 'Income']]}
        onChange={(next) => { set('kind', next); set('category_id', ''); }} />
      <Field label="Amount" {...amountProps} min="0.01" placeholder="0.00" autoFocus={!transaction}
        prefix={wallet && symbol(wallet.currency)} {...bind('amount')} />
      <Field label="Category" as="select" required {...bind('category_id')}>
        <option value="" disabled>Choose a category</option>
        {categories.filter((c) => c.kind === values.kind).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Field>
      <div className="field-row">
        <Field label="Wallet" as="select" required {...bind('wallet_id')}>{walletOptions(wallets)}</Field>
        <Field label="Date" type="date" required max={today()} {...bind('occurred_on')} />
      </div>
      <Field label="Note (optional)" maxLength={140} {...bind('note')} />
      <FormMessage form={form} />
      <footer className="dialog-actions">
        {transaction && <DeleteButton path={`/transactions/${transaction.id}`} what="Transaction" onDone={onDone} />}
        <Button variant="primary" type="submit" busy={form.busy}>
          {transaction ? 'Save changes' : values.kind === 'income' ? 'Add income' : 'Add expense'}
        </Button>
      </footer>
    </form>
  );
}

function TransferForm({ to, wallets, rates, onDone }) {
  const first = wallets.find((w) => w.id !== to)?.id ?? '';
  const form = useForm({ from_wallet_id: first, to_wallet_id: to ?? wallets.find((w) => w.id !== first)?.id ?? '', amount: '', received: '', occurred_on: today() });
  const save = useSave(onDone);
  const { values, bind } = form;
  const from = wallets.find((w) => w.id === Number(values.from_wallet_id));
  const target = wallets.find((w) => w.id === Number(values.to_wallet_id));

  if (wallets.length < 2) return <p className="muted">Add a second wallet first, then you can move money between them.</p>;

  const converting = from.currency !== target.currency;
  const rate = rates[from.currency] / rates[target.currency];
  const estimate = Number(values.amount) > 0 ? (Number(values.amount) * rate).toFixed(2) : '';
  const send = (v) => save('POST', '/transfers', { ...v, received: converting ? v.received || estimate : undefined }, 'Money moved');

  return (
    <form onSubmit={form.submit(send)}>
      <div className="field-row">
        <Field label="From" as="select" {...bind('from_wallet_id')}>{walletOptions(wallets)}</Field>
        <Field label="To" as="select" {...bind('to_wallet_id')}>{walletOptions(wallets)}</Field>
      </div>
      <Field label="Amount" {...amountProps} min="0.01" placeholder="0.00" autoFocus prefix={symbol(from.currency)} {...bind('amount')} />
      {converting && (
        <Field label="Amount that arrived" {...amountProps} required={false} min="0.01" prefix={symbol(target.currency)}
          placeholder={estimate || '0.00'} {...bind('received')}
          hint={`Leave empty to use 1 ${from.currency} = ${money(rate, target.currency, { maximumFractionDigits: 4 })}.`} />
      )}
      <Field label="Date" type="date" required max={today()} {...bind('occurred_on')} />
      <FormMessage form={form} />
      <footer className="dialog-actions"><Button variant="primary" type="submit" busy={form.busy}>Move money</Button></footer>
    </form>
  );
}

export const WALLET_TYPES = { bank: 'Bank account', cash: 'Cash', upi: 'UPI', card: 'Card', savings: 'Savings' };

function WalletForm({ wallet, onDone }) {
  const { user } = useData();
  const form = useForm(wallet ?? { name: '', type: 'bank', currency: user.currency, opening_balance: '', last4: '' });
  const save = useSave(onDone);
  const { values, bind } = form;
  const send = ({ name, type, currency, opening_balance, last4 }) => {
    const body = { name, type, opening_balance, last4: type === 'cash' ? '' : last4 ?? '' };
    return wallet ? save('PATCH', `/wallets/${wallet.id}`, body, 'Changes saved') : save('POST', '/wallets', { ...body, currency }, 'Wallet added');
  };
  return (
    <form onSubmit={form.submit(send)}>
      <Field label="Name" required maxLength={40} autoFocus={!wallet} {...bind('name')} />
      <div className="field-row">
        <Field label="Type" as="select" {...bind('type')}>
          {Object.entries(WALLET_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Field>
        <Field label="Currency" as="select" disabled={Boolean(wallet)} hint={wallet && 'Set when the wallet was created.'} {...bind('currency')}>
          {Object.entries(CURRENCY_NAMES).map(([code, name]) => <option key={code} value={code}>{`${code}, ${name}`}</option>)}
        </Field>
      </div>
      <Field label="Starting balance" type="number" inputMode="decimal" step="0.01" placeholder="0.00" prefix={symbol(values.currency)}
        hint="What was in it before you began tracking." {...bind('opening_balance')} />
      {values.type !== 'cash' && (
        <Field label="Last 4 digits (optional)" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" autoComplete="off" {...bind('last4')} />
      )}
      <FormMessage form={form} />
      <footer className="dialog-actions">
        {wallet && <DeleteButton path={`/wallets/${wallet.id}`} what="Wallet" onDone={onDone} />}
        <Button variant="primary" type="submit" busy={form.busy}>{wallet ? 'Save changes' : 'Add wallet'}</Button>
      </footer>
    </form>
  );
}

function GoalForm({ goal, onDone }) {
  const { user } = useData();
  const form = useForm(goal ?? { name: '', target_amount: '', target_date: '' });
  const save = useSave(onDone);
  const { bind } = form;
  const send = ({ name, target_amount, target_date }) => {
    const body = { name, target_amount, target_date: target_date ?? '' };
    return goal ? save('PATCH', `/goals/${goal.id}`, body, 'Changes saved') : save('POST', '/goals', body, 'Goal added');
  };
  return (
    <form onSubmit={form.submit(send)}>
      <Field label="What are you saving for?" required maxLength={60} autoFocus={!goal} {...bind('name')} />
      <Field label="Target amount" {...amountProps} min="0.01" prefix={symbol(user.currency)} {...bind('target_amount')} />
      <Field label="Target date (optional)" type="date" {...bind('target_date')} />
      <FormMessage form={form} />
      <footer className="dialog-actions">
        {goal && <DeleteButton path={`/goals/${goal.id}`} what="Goal" onDone={onDone} />}
        <Button variant="primary" type="submit" busy={form.busy}>{goal ? 'Save changes' : 'Add goal'}</Button>
      </footer>
    </form>
  );
}

function ContributeForm({ goal, onDone }) {
  const { user } = useData();
  const [direction, setDirection] = useState('in');
  const form = useForm({ amount: '' });
  const save = useSave(onDone);
  const send = ({ amount }) =>
    save('POST', `/goals/${goal.id}/contributions`, { amount: direction === 'in' ? Number(amount) : -Number(amount) },
      direction === 'in' ? `Set aside for ${goal.name}` : `Taken out of ${goal.name}`);
  return (
    <form onSubmit={form.submit(send)}>
      <p className="muted">{money(goal.saved_amount, user.currency)} saved of {money(goal.target_amount, user.currency)}. This earmarks money, it does not change your wallet balances.</p>
      <Segmented legend="Direction" name="direction" value={direction} options={[['in', 'Set aside'], ['out', 'Take out']]} onChange={setDirection} />
      <Field label="Amount" {...amountProps} min="0.01" placeholder="0.00" autoFocus prefix={symbol(user.currency)} {...form.bind('amount')} />
      <FormMessage form={form} />
      <footer className="dialog-actions">
        <Button variant="primary" type="submit" busy={form.busy}>{direction === 'in' ? 'Set aside' : 'Take out'}</Button>
      </footer>
    </form>
  );
}

function CategoryForm({ category, onDone }) {
  const { user } = useData();
  const form = useForm(category ?? { name: '', kind: 'expense', monthly_budget: '' });
  const save = useSave(onDone);
  const { values, set, bind } = form;
  const send = ({ name, kind, monthly_budget }) => {
    const body = { name, monthly_budget: kind === 'expense' ? monthly_budget ?? '' : '' };
    return category ? save('PATCH', `/categories/${category.id}`, body, 'Changes saved') : save('POST', '/categories', { ...body, kind }, 'Category added');
  };
  return (
    <form onSubmit={form.submit(send)}>
      {!category && <Segmented legend="Type" name="kind" value={values.kind} options={[['expense', 'Expense'], ['income', 'Income']]} onChange={(k) => set('kind', k)} />}
      <Field label="Name" required maxLength={40} autoFocus={!category} {...bind('name')} />
      {values.kind === 'expense' && (
        <Field label="Monthly budget (optional)" {...amountProps} required={false} min="0.01" prefix={symbol(user.currency)}
          hint="You will see how close you are to it in Analytics." {...bind('monthly_budget')} />
      )}
      <FormMessage form={form} />
      <footer className="dialog-actions">
        {category && <DeleteButton path={`/categories/${category.id}`} what="Category" onDone={onDone} />}
        <Button variant="primary" type="submit" busy={form.busy}>{category ? 'Save changes' : 'Add category'}</Button>
      </footer>
    </form>
  );
}

function WithWallets({ children }) {
  const requests = [useApi('/wallets'), useApi('/categories'), useApi('/rates')];
  return <Loaded from={requests} height={360}>{(wallets, categories, { rates }) => children({ wallets, categories, rates })}</Loaded>;
}

const DIALOGS = {
  transaction: {
    title: (p) => (p.transaction ? 'Edit transaction' : 'Add transaction'),
    render: (p) => <WithWallets>{(lists) => <TransactionForm {...p} {...lists} />}</WithWallets>,
  },
  transfer: { title: () => 'Move money', render: (p) => <WithWallets>{(lists) => <TransferForm {...p} {...lists} />}</WithWallets> },
  wallet: { title: (p) => (p.wallet ? 'Edit wallet' : 'Add wallet'), render: (p) => <WalletForm {...p} /> },
  goal: { title: (p) => (p.goal ? 'Edit goal' : 'Add goal'), render: (p) => <GoalForm {...p} /> },
  contribute: { title: (p) => p.goal.name, render: (p) => <ContributeForm {...p} /> },
  category: { title: (p) => (p.category ? 'Edit category' : 'Add category'), render: (p) => <CategoryForm {...p} /> },
};

const DialogContext = createContext(null);
/** open('transaction', { kind: 'income' }) shows that dialog from anywhere in the app. */
export const useDialogs = () => useContext(DialogContext);

export function DialogProvider({ children }) {
  const [current, setCurrent] = useState(null);
  const open = useMemo(() => (type, props = {}) => setCurrent({ type, props }), []);
  const close = () => setCurrent(null);
  const dialog = current && DIALOGS[current.type];
  return (
    <DialogContext value={open}>
      {children}
      {dialog && (
        <Dialog title={dialog.title(current.props)} onClose={close}>
          {dialog.render({ ...current.props, onDone: close })}
        </Dialog>
      )}
    </DialogContext>
  );
}
