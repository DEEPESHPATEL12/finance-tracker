import { useState } from 'react';

/** Values, field errors and submit state for one form. */
export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const [fields, setFields] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setFields((f) => ({ ...f, [name]: undefined }));
  };

  return {
    values, set, busy, message,
    /** Spread onto a <Field>: value, change handler and error. */
    bind: (name) => ({ name, value: values[name] ?? '', onChange: (e) => set(name, e.target.value), error: fields[name] }),
    submit: (send) => async (event) => {
      event.preventDefault();
      if (busy) return;
      const form = event.currentTarget;
      setBusy(true);
      setMessage('');
      setFields({});
      try {
        await send(values);
      } catch (err) {
        setFields(err.fields ?? {});
        setMessage(err.message);
        // Take the person straight to the first problem.
        requestAnimationFrame(() => form.querySelector('[aria-invalid="true"]')?.focus());
      } finally {
        setBusy(false);
      }
    },
  };
}
