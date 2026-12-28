import { useState } from 'react';
import { api } from '../api.js';
import { useData } from '../data.jsx';
import { Button } from '../ui/basics.jsx';
import { useToast } from '../ui/Toasts.jsx';

export function FormMessage({ form }) {
  return <p className="form-message" role="alert">{form.message}</p>;
}

/** Deleting takes two clicks: the second one names what will happen. */
export function DeleteButton({ path, what, onDone }) {
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState('');
  const { refresh } = useData();
  const toast = useToast();
  const remove = async () => {
    try {
      await api('DELETE', path);
      toast(`${what} deleted`);
      refresh();
      onDone();
    } catch (err) {
      setError(err.message);
      setArmed(false);
    }
  };
  return (
    <>
      <Button variant="danger" icon="trash" onClick={armed ? remove : () => setArmed(true)} onBlur={() => setArmed(false)}>
        {armed ? 'Delete for good' : 'Delete'}
      </Button>
      {error && <p className="form-message" role="alert">{error}</p>}
    </>
  );
}

/** Saves a form, then closes it, refreshes every number and confirms. */
export function useSave(onDone) {
  const { refresh } = useData();
  const toast = useToast();
  return async (method, path, body, message) => {
    await api(method, path, body);
    refresh();
    toast(message);
    onDone();
  };
}
