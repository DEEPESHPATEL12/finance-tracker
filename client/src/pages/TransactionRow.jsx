import { Icon } from '../ui/Icon.jsx';
import { Money } from '../ui/Money.jsx';

export function TransactionRow({ item, detail, onOpen }) {
  const income = item.kind === 'income';
  return (
    <li>
      <button type="button" className="row" onClick={onOpen}>
        <span className="row-icon" data-kind={item.kind}><Icon name={income ? 'down' : 'up'} size={20} /></span>
        <span className="row-text"><strong>{item.note || item.category}</strong><small>{detail}</small></span>
        <span className="row-amount" data-kind={item.kind}><Money amount={income ? item.amount : -item.amount} currency={item.currency} sign /></span>
      </button>
    </li>
  );
}
