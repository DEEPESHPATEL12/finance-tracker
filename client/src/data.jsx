import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const DataContext = createContext(null);

/** Holds the logged-in user, and a version number that goes up after every change. */
export function DataProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined: still checking, null: logged out
  const [version, setVersion] = useState(0);
  const [startError, setStartError] = useState(null);

  const loadUser = useCallback(() => {
    setStartError(null);
    api('GET', '/auth/me').then(setUser, (err) => (err.status === 401 ? setUser(null) : setStartError(err)));
  }, []);
  useEffect(loadUser, [loadUser]);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo(
    () => ({ user, setUser, version, refresh, startError, loadUser }),
    [user, version, refresh, startError, loadUser]
  );
  return <DataContext value={value}>{children}</DataContext>;
}

export const useData = () => useContext(DataContext);

/**
 * Loads `path` and loads it again after any change in the app, which is how every
 * number on screen stays current. The previous data stays visible while reloading.
 */
export function useApi(path) {
  const { version, setUser } = useData();
  const [state, setState] = useState({ data: null, error: null, path: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api('GET', path, undefined, controller.signal).then(
      (data) => setState({ data, error: null, path }),
      (error) => {
        if (error.name === 'AbortError') return;
        if (error.status === 401) setUser(null);
        else setState((s) => ({ ...s, error, path }));
      }
    );
    return () => controller.abort();
  }, [path, version, attempt, setUser]);

  return { ...state, stale: state.path !== path, retry: () => setAttempt((a) => a + 1) };
}
