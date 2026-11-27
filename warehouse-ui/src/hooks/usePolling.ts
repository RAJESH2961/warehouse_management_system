import { useCallback, useEffect, useRef, useState } from "react";

export function usePolling<T>(fetcher: () => Promise<T>, interval = 4000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const active = useRef(false);
  const busy = useRef(false);
  const refresh = useCallback(async () => {
    if (busy.current || !active.current) return;
    busy.current = true;
    try {
      const next = await fetcher();
      if (active.current) {
        setData(next);
        setError("");
      }
    } catch (reason) {
      if (active.current)
        setError(
          reason instanceof Error
            ? reason.message
            : "Unable to connect to API.",
        );
    } finally {
      busy.current = false;
      if (active.current) setLoading(false);
    }
  }, [fetcher]);
  useEffect(() => {
    active.current = true;
    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, interval);
    return () => {
      active.current = false;
      window.clearInterval(timer);
    };
  }, [refresh, interval]);
  return { data, error, loading, refresh };
}
