import { useState } from 'react';
import { api } from '../api.js';
import { useData } from '../data.jsx';
import { FormMessage } from '../forms/FormParts.jsx';
import { useForm } from '../forms/useForm.js';
import { Button } from '../ui/basics.jsx';
import { Field } from '../ui/Field.jsx';

export function AuthPage() {
  const { setUser } = useData();
  const [mode, setMode] = useState('login');
  const [visible, setVisible] = useState(false);
  const form = useForm({ name: '', email: '', password: '' });
  const joining = mode === 'register';

  return (
    <main className="auth">
      <div className="auth-intro">
        <p className="brand"><img src="/favicon.svg" alt="" width="34" height="34" />Finance Tracker</p>
        <h1>See where your money goes, in every currency you use.</h1>
      </div>
      <div className="auth-panel">
        <form onSubmit={form.submit(async (values) => setUser(await api('POST', `/auth/${mode}`, values)))}>
          <h2>{joining ? 'Create your account' : 'Log in'}</h2>
          {joining && <Field label="Name" required maxLength={80} autoComplete="name" {...form.bind('name')} />}
          <Field label="Email" type="email" required autoComplete="email" {...form.bind('email')} />
          <Field label="Password" type={visible ? 'text' : 'password'} required minLength={joining ? 8 : undefined}
            autoComplete={joining ? 'new-password' : 'current-password'} hint={joining ? 'At least 8 characters.' : undefined} {...form.bind('password')} />
          <label className="checkbox"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />Show password</label>
          <FormMessage form={form} />
          <Button variant="primary" type="submit" busy={form.busy}>{joining ? 'Create account' : 'Log in'}</Button>
          <p className="muted auth-switch">
            {joining ? 'Already have an account?' : 'New here?'}{' '}
            <button type="button" className="link" onClick={() => setMode(joining ? 'login' : 'register')}>{joining ? 'Log in' : 'Create an account'}</button>
          </p>
        </form>
      </div>
    </main>
  );
}
