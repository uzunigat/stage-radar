const months = [
  "janvier january",
  "fevrier february",
  "mars march",
  "avril april",
  "mai may",
  "juin june",
  "juillet july",
  "aout august",
  "septembre september",
  "octobre october",
  "novembre november",
  "decembre december",
];
export function startKey(value = "") {
  const t = (value || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (/des que possible|immediatement|des maintenant/.test(t)) return 0;
  if (/^\d{4}-\d\d-\d\d$/.test(t)) return Number(t.replaceAll("-", ""));
  const numeric = t.match(/^(?:(\d{1,2})\/)?(\d{1,2})\/(20\d\d)$/);
  if (numeric)
    return +numeric[3] * 10000 + +numeric[2] * 100 + Number(numeric[1] || 1);
  const year = t.match(/20\d\d/)?.[0];
  const words = t.match(/[a-z]+/g) || [];
  const month = months.findIndex((pair) =>
    pair.split(" ").some((word) => words.includes(word)),
  );
  if (!year || month < 0) return Infinity;
  return (
    year * 10000 +
    (month + 1) * 100 +
    Number(t.match(/\b\d{1,2}(?=er|\b)/)?.[0] || 1)
  );
}
export function monthly(value) {
  if (!value || !/(?:mois|mensuel|monthly|per month|\/month)/i.test(value))
    return 0;
  const number = value.match(/\d+(?:[ .,’]\d{3})*(?:[.,]\d{1,2})?/)?.[0];
  return number
    ? Number(number.replace(/[ .,’](?=\d{3}\b)/g, "").replace(",", ".")) *
        (/\d\s*k/i.test(value) ? 1000 : 1)
    : 0;
}
export const orders = {
  recommended: "Priorité aux entreprises cyber",
  diverse: "Diversifier les entreprises",
  exact: "4 mois fixes en premier",
  recent: "Publication récente",
  pay: "Rémunération mensuelle",
  rating: "Note employeur",
  start: "Début le plus proche",
};
export function compare(order) {
  return (a, b) => {
    if (order === "exact") {
      const group = (j) => j.months.includes(4) ? 0 : j.negotiation ? 2 : 1;
      if (group(a) !== group(b)) return group(a) - group(b);
    }
    const exact = Number(a.months.length > 1) - Number(b.months.length > 1);
    const recent = (b.date || "").localeCompare(a.date || "");
    const primary = {
      recommended: exact || Number(!!b.fresh) - Number(!!a.fresh),
      exact,
      recent,
      pay: monthly(b.pay) - monthly(a.pay),
      rating: (b.rating?.stars || 0) - (a.rating?.stars || 0),
      start: startKey(a.start) - startKey(b.start),
    };
    return primary[order] || exact || recent || a.url.localeCompare(b.url);
  };
}

export function priority(job) {
  if (job.cyberEmployer) return 0;
  return job.labels?.["Cybersécurité"] || job.cat === "Cybersécurité" ? 1 : 2;
}

export const STALE_DAYS = 90;
export function ageDays(date, now = new Date()) {
  const published = Date.parse(date || "");
  return Number.isNaN(published)
    ? null
    : Math.floor((now - published) / 86400000);
}
export const isStale = (job, now) => ageDays(job.date, now) > STALE_DAYS;

export function rank(rows, order, now = new Date()) {
  const sorted = [...rows].sort(compare(order));
  if (order !== "recommended" && order !== "diverse") return sorted;
  const counts = new Map();
  return sorted
    .map((job) => {
      const tier =
        (job.negotiation ? 6 : job.months.length ? 0 : 3) +
        (order === "recommended" ? priority(job) : 0) +
        (isStale(job, now) ? 9 : 0);
      const key = tier + job.company.toLowerCase().replace(/\W/g, "");
      const position = counts.get(key) || 0;
      counts.set(key, position + 1);
      return { tier, position, job };
    })
    .sort((a, b) => a.tier - b.tier || a.position - b.position)
    .map((row) => row.job);
}
