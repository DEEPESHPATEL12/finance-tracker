import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, toQuery } from '../api.js';
import { useApi, useData } from '../data.jsx';
import { useDialogs } from '../forms/dialogs.jsx';
import { relativeDay } from '../format.js';
import { Button, Empty, Loaded } from '../ui/basics.jsx';
import { Field } from '../ui/Field.jsx';
import { Icon } from '../ui/Icon.jsx';
import { useToast } from '../ui/Toasts.jsx';
import { TransactionRow } from './TransactionRow.jsx';

const NONE = { q: '', kind: '', wallet_id: '', category_id: '', from: '', to: '' };

/** Waits for a pause in typing, so each key press does not send a request. */
function useSettled(value, delay = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

const byDay = (items) => Map.groupBy ? [...Map.groupBy(items, (t) => t.occurred_on)] : Object.entries(items.reduce((all, t) => ({ ...all, [t.occurred_on]: [...(all[t.occurred_on] ?? []), t] }), {}));

function Results({ filters, onClear }) {
  const open = useDialogs();
  const toast = useToast();
  const { version } = useData();
  const query = toQuery(filters);
  const first = useApi(`/transactions?${query}`);
  const [more, setMore] = useState({ key: '', items: [], page: 1 });
  const [busy, setBusy] = useState(false);
  const key = `${query}#${version}`;
  const extra = more.key === key ? more : { items: [], page: 1 };

  const loadMore = async () => {
    setBusy(true);
    try {
      const next = await api('GET', `/transactions?${query}&page=${extra.page + 1}`);
      setMore({ key, items: [...extra.items, ...next.items], page: next.page });
    } catch (err) {
      toast(err.message, 'bad');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Loaded from={first} height={600}>
      {({ items, total }) => {
        if (!total) {
          return query
            ? <Empty title="No matches" action={<Button onClick={onClear}>Clear filters</Button>}>Try a different search, or remove a filter.</Empty>
            : <Empty title="Nothing here yet" action={<Button onClick={() => open('transaction')}>Add your first transaction</Button>}>Income and expenses you add will show up here.</Empty>;
        }
        const all = [...items, ...extra.items];
        return (
          <>
            <div className="results-head">
              <p className="muted" role="status">{total === 1 ? '1 transaction' : `${total} transactions`}</p>
              <a className="link" href={`/api/transactions/export.csv?${query}`} download><Icon name="download" size={18} />Download CSV</a>
            </div>
            {byDay(all).map(([day, list]) => (
              <section key={day} className="day">
                <h2>{relativeDay(day)}</h2>
                <ul className="rows">{list.map((t) => <TransactionRow key={t.id} item={t} detail={`${t.category}, ${t.wallet}`} onOpen={() => open('transaction', { transaction: t })} />)}</ul>
              </section>
            ))}
            {all.length < total && <Button busy={busy} onClick={loadMore}>Show more</Button>}
          </>
        );
      }}
    </Loaded>
  );
}

export function Activity() {
  const [params] = useSearchParams();
  const [filters, setFilters] = useState(NONE);
  const wallets = useApi('/wallets');
  const categories = useApi('/categories');
  const settled = useSettled(filters);
  const bind = (name) => ({ value: filters[name], onChange: (e) => setFilters({ ...filters, [name]: e.target.value }) });
  const search = params.has('search');
  useEffect(() => { if (search) document.querySelector('input[type="search"]')?.focus(); }, [search]);

  return (
    <div className="page activity">
      <h1>Activity</h1>
      <div className="filters" role="search">
        <Field label="Search" type="search" placeholder="Note or category" maxLength={100} {...bind('q')} />
        <Field label="Type" as="select" {...bind('kind')}><option value="">All</option><option value="income">Income</option><option value="expense">Expenses</option></Field>
        <Field label="Category" as="select" {...bind('category_id')}><option value="">All</option>{categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Field>
        <Field label="Wallet" as="select" {...bind('wallet_id')}><option value="">All</option>{wallets.data?.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Field>
        <Field label="From" type="date" {...bind('from')} />
        <Field label="To" type="date" {...bind('to')} />
      </div>
      <Results filters={settled} onClear={() => setFilters(NONE)} />
    </div>
  );
}
