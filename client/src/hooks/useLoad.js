import { useCallback, useEffect, useState } from 'react';

/**
 * Loads data and tracks the loading and error states.
 * `load` must keep the same identity between renders (use useCallback when it
 * depends on values). A new `load`, or calling reload(), fetches again.
 */
export function useLoad(load) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false; // ignore the answer to an outdated request
    load()
      .then((data) => !cancelled && setState({ data, error: null, loading: false }))
      .catch((error) => !cancelled && setState({ data: null, error: error.message, loading: false }));
    return () => {
      cancelled = true;
    };
  }, [load, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const setData = useCallback((data) => setState({ data, error: null, loading: false }), []);

  return { ...state, reload, setData };
}
