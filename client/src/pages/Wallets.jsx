import { useState } from 'react';
import { SparkBars } from '../charts/Sparks.jsx';
import { useApi, useData } from '../data.jsx';
import { useDialogs, WALLET_TYPES } from '../forms/dialogs.jsx';
import { DeleteButton } from '../forms/FormParts.jsx';
import { fullDate, money } from '../format.js';
import { Button, Empty, IconButton, Loaded, Section } from '../ui/basics.jsx';
import { Flag } from '../ui/Flag.jsx';
import { Icon } from '../ui/Icon.jsx';
import { Money } from '../ui/Money.jsx';

function WalletCard({ wallet, onOpen }) {
  const { user } = useData();
  const note = wallet.currency === user.currency ? WALLET_TYPES[wallet.type] : `About ${money(wallet.base_balance, user.currency)}`;
  return (
    <li>
      <button type="button" className="wallet-card" data-type={wallet.type} onClick={onOpen}>
        <span className="wallet-icon"><Icon name={wallet.type} size={26} /><Flag currency={wallet.currency} size={20} /></span>
        <span className="wallet-text">
          <strong>{wallet.name}</strong>
          <span className="wallet-balance"><Money amount={wallet.balance} currency={wallet.currency} /></span>
          {note !== wallet.name && <small>{note}</small>}
        </span>
        <SparkBars values={wallet.activity} />
      </button>
    </li>
  );
}

function Rates({ data, wallets }) {
  const { user } = useData();
  const used = [...new Set(wallets.map((w) => w.currency))].filter((c) => c !== user.currency);
  if (!used.length) return null;
  return (
    <Section title="Exchange rates">
      <ul className="rates">
        {used.map((c) => <li key={c}><Flag currency={c} size={30} />{c} = {money(data.rates[c], user.currency)}</li>)}
      </ul>
      <p className="muted small">{data.date ? `European Central Bank rates from ${fullDate(data.date)}.` : 'Approximate built-in rates. They update when the server can reach the rate service.'} Totals use these rates.</p>
    </Section>
  );
}

function Transfers({ transfers }) {
  if (!transfers.length) return <Empty title="No transfers yet">When you move money between wallets, it shows up here.</Empty>;
  return (
    <ul className="rows">
      {transfers.map((t) => (
        <li key={t.id} className="row">
          <span className="row-icon"><Icon name="transfer" size={20} /></span>
          <span className="row-text"><strong>{t.from_wallet} to {t.to_wallet}</strong><small>{fullDate(t.occurred_on)}{t.from_currency !== t.to_currency && `, ${money(t.received, t.to_currency)} arrived`}</small></span>
          <span className="row-amount"><Money amount={t.amount} currency={t.from_currency} /></span>
          <DeleteButton path={`/transfers/${t.id}`} what="Transfer" onDone={() => {}} />
        </li>
      ))}
    </ul>
  );
}

export function Wallets() {
  const open = useDialogs();
  const [tab, setTab] = useState('wallets');
  const wallets = useApi('/wallets');
  const rates = useApi('/rates');
  const transfers = useApi('/transfers');

  return (
    <div className="page wallets">
      <div className="page-head"><h1>Wallets</h1><IconButton icon="plus" label="Add wallet" tone="accent" onClick={() => open('wallet')} /></div>
      <div className="tabs" role="group" aria-label="Show">
        {[['wallets', 'My wallets'], ['transfers', 'Transfers']].map(([id, label]) => <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      {tab === 'transfers' ? <Loaded from={transfers} height={400}>{(t) => <Transfers transfers={t} />}</Loaded> : (
        <>
          <Loaded from={wallets} height={330}>
            {(list) => list.length
              ? <ul className="wallet-list">{list.map((w) => <WalletCard key={w.id} wallet={w} onOpen={() => open('wallet', { wallet: w })} />)}</ul>
              : <Empty title="No wallets" action={<Button onClick={() => open('wallet')}>Add a wallet</Button>}>Add the places you keep money, such as a bank account or cash.</Empty>}
          </Loaded>
          <div className="split">
            <Section title="Move money to">
              <Loaded from={wallets} height={110}>
                {(list) => (
                  <ul className="recipients">
                    <li><button type="button" onClick={() => open('wallet')}><span className="recipient-add"><Icon name="plus" /></span>New</button></li>
                    {list.map((w) => <li key={w.id}><button type="button" onClick={() => open('transfer', { to: w.id })}><span data-type={w.type}><Icon name={w.type} /></span>{w.name}</button></li>)}
                  </ul>
                )}
              </Loaded>
            </Section>
            <Loaded from={[rates, wallets]} height={150}>{(r, w) => <Rates data={r} wallets={w} />}</Loaded>
          </div>
        </>
      )}
    </div>
  );
}
