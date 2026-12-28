import { Icon } from './Icon.jsx';

export function Button({ variant = 'quiet', icon, busy, children, type = 'button', ...props }) {
  return (
    <button type={type} className="button" data-variant={variant} disabled={busy || props.disabled} aria-busy={busy || undefined} {...props}>
      {busy ? <span className="spinner" aria-hidden="true" /> : icon && <Icon name={icon} size={20} />}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, tone, ...props }) {
  return (
    <button type="button" className="icon-button" data-tone={tone} aria-label={label} title={label} {...props}>
      <Icon name={icon} />
    </button>
  );
}

export function Section({ title, action, children, className = '' }) {
  return (
    <section className={`section ${className}`}>
      <div className="section-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A labelled progress bar. The numbers are always written out beside it. */
export function Meter({ label, value, max, text, tone = 'good' }) {
  const share = max > 0 ? Math.min(value / max, 1) : 0;
  return (
    <div className="meter">
      <div className="meter-text"><span>{label}</span><span>{text}</span></div>
      <div className="meter-track" role="progressbar" aria-label={label}
        aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100}>
        <div className="meter-fill" data-tone={tone} style={{ transform: `translateX(${(share - 1) * 100}%)` }} />
      </div>
    </div>
  );
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <p className="empty-title">{title}</p>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export const Skeleton = ({ height }) => <div className="skeleton" style={{ height }} aria-hidden="true" />;

/** Shows a skeleton, an error with a retry, or the content, for one or more requests. */
export function Loaded({ from, height = 160, children }) {
  const requests = [].concat(from);
  const failed = requests.find((r) => r.error);
  if (failed) {
    return (
      <div className="empty" role="alert">
        <p className="empty-title">This did not load</p>
        <p>{failed.error.message}</p>
        <Button onClick={() => requests.forEach((r) => r.error && r.retry())}>Try again</Button>
      </div>
    );
  }
  if (requests.some((r) => !r.data)) return <Skeleton height={height} />;
  return <div className="loaded" data-stale={requests.some((r) => r.stale) || undefined}>{children(...requests.map((r) => r.data))}</div>;
}
