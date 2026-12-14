import { useCallback, useEffect, useRef, useState } from "react";

// Loads data for a page and remembers it.
//
//   const { data, loading, error, reload } = useLoad(() => get("/sites"), []);
//
// - loader : a function that returns a Promise (usually an API call)
// - deps   : like useEffect - when a value in this list changes, the data is loaded again
// - reload : call it after saving something to show the fresh data
export function useLoad(loader, deps) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(loader, deps);

  // Each load gets a number; only the newest one may update the page
  // (a slow older answer must not overwrite a newer one after a filter change).
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const call = ++latest.current;
    setLoading(true);
    setError(null);
    try {
      const result = await load();
      if (call === latest.current) setData(result);
    } catch (err) {
      if (call === latest.current) setError(err.message);
    } finally {
      if (call === latest.current) setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, error, reload };
}
