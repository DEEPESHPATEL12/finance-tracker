import { useId } from 'react';

/** Label, control, hint and error, wired together for screen readers. */
export function Field({ label, hint, error, as: Control = 'input', children, prefix, ...props }) {
  const id = useId();
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="control" data-invalid={error ? true : undefined}>
        {prefix && <span className="control-prefix" aria-hidden="true">{prefix}</span>}
        <Control id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...props}>
          {children}
        </Control>
      </div>
      {error && <p className="field-error" id={`${id}-error`}>{error}</p>}
      {hint && <p className="field-hint" id={`${id}-hint`}>{hint}</p>}
    </div>
  );
}

/** A row of options where exactly one is chosen. */
export function Segmented({ legend, name, value, options, onChange }) {
  return (
    <fieldset className="segmented">
      <legend className="sr-only">{legend}</legend>
      {options.map(([option, label]) => (
        <label key={option}>
          <input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
