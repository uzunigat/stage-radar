export const DEFAULT_FILTERS = {
  query: "",
  city: "France entière",
  category: "Tous",
  duration: "both",
  age: "",
  level: "",
  cyberOnly: false,
  discoveryOnly: false,
};

function read(key) {
  try {
    return JSON.parse(localStorage[key] || "{}") || {};
  } catch {
    return {};
  }
}

/** Display settings stay in the browser. Older versions kept them with tracking. */
export function loadSettings() {
  const saved = read("radar-ui");
  return {
    mapOpen: saved.mapOpen ?? false,
    dark: saved.dark ?? read("radar").dark ?? globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false,
    order: saved.order || "recommended",
    filters: { ...DEFAULT_FILTERS, ...saved.filters },
  };
}
export function saveSettings(settings) {
  localStorage["radar-ui"] = JSON.stringify(settings);
}

/** Records saved in the browser before tracking moved to SQLite. */
export function legacyRecords() {
  if (localStorage["radar-imported"]) return {};
  return Object.fromEntries(
    Object.entries(read("radar")).filter(
      ([url, record]) =>
        url.startsWith("https://") && record && typeof record === "object",
    ),
  );
}
export function markImported() {
  localStorage["radar-imported"] = "1";
}
