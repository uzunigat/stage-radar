import { useState, useEffect } from "react";

export default function useOffers() {
  const [data, setData] = useState({ jobs: [], sources: {}, status: {} }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const [events, updateEvents] = useState([]);
  async function load(refresh) {
    updateEvents([]);
    setBusy(true);
    setError(false);
    try {
      const res = await fetch(
        refresh ? "/refresh" : "/api",
        refresh ? { method: "POST", headers: { "X-Radar": "1" } } : {},
      );
      if (!res.ok) throw Error();
      if (!refresh) {
        setData(await res.json());
        return;
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) throw Error("Incomplete refresh");
        const lines = (buffer + value).split("\n");
        buffer = lines.pop();
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.result) {
            setData(event.result);
            return;
          }
          updateEvents((prev) => [...prev, event]);
        }
      }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    load(false);
  }, []);
  return { data, busy, error, events, refresh: () => load(true) };
}
