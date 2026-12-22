import { useState, useEffect, useRef } from "react";
import { legacyRecords, markImported } from "./settings.mjs";

async function post(body, options) {
  const res = await fetch("/tracking", {
    method: "POST",
    headers: { "X-Radar": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
    ...options,
  });
  if (!res.ok) throw Error("Tracking not saved");
}

export default function useTracking() {
  const [records, setRecords] = useState({}),
    [ready, setReady] = useState(false),
    [error, setError] = useState(false);
  const pending = useRef({}),
    sending = useRef(false),
    retry = useRef(null);

  // One request at a time, so a slow save cannot overwrite a later one.
  async function flush() {
    if (sending.current) return;
    clearTimeout(retry.current);
    sending.current = true;
    while (Object.keys(pending.current).length) {
      const batch = pending.current;
      pending.current = {};
      try {
        await post({ records: batch });
        setError(false);
      } catch {
        pending.current = { ...batch, ...pending.current };
        setError(true);
        retry.current = setTimeout(flush, 5000);
        break;
      }
    }
    sending.current = false;
  }

  function save(url, record) {
    setRecords((prev) => ({ ...prev, [url]: record }));
    pending.current = { ...pending.current, [url]: record };
    flush();
  }

  useEffect(() => {
    async function load() {
      try {
        const legacy = legacyRecords();
        if (Object.keys(legacy).length)
          await post({ records: legacy, import: true });
        const res = await fetch("/tracking");
        if (!res.ok) throw Error();
        setRecords(await res.json());
        markImported();
        setReady(true);
      } catch {
        setError(true);
      }
    }
    load();
    const leave = () => {
      if (Object.keys(pending.current).length)
        post({ records: pending.current }, { keepalive: true }).catch(() => {});
    };
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);

  return { records, ready, error, save };
}
