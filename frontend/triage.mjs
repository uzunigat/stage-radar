export const TO_CHECK = "À vérifier";
export const APPLIED = ["Envoyée", "Entretien", "Acceptée", "Refusée"];
const FOLLOW_UP_DAYS = 14;

const iso = (date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
export const today = () => iso(new Date());

export function changeState(record, state, now = new Date()) {
  if (state !== "Envoyée" || record.applied) return { state };
  const reminder = new Date(now);
  reminder.setDate(reminder.getDate() + FOLLOW_UP_DAYS);
  return { state, applied: iso(now), followUp: iso(reminder) };
}

export const isApplied = (record) => APPLIED.includes(record?.state);
export const isDue = (record, day = today()) =>
  ["Envoyée", "Entretien"].includes(record?.state) &&
  !!record.followUp &&
  record.followUp <= day;

export function companyKey(job) {
  // Confidential listings share a label, not an employer.
  return job.company.startsWith("Employeur confidentiel")
    ? job.url
    : job.company.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** One row per employer, at the position of its best-ranked offer. */
export function groupRows(jobs, expanded, grouped = true) {
  if (!grouped) return jobs.map((job) => ({ job, others: 0 }));
  const groups = new Map();
  for (const job of jobs) {
    const key = companyKey(job);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(job);
  }
  return [...groups].flatMap(([key, [head, ...rest]]) => [
    { job: head, key, others: rest.length },
    ...(expanded.has(key)
      ? rest.map((job) => ({ job, key, others: 0, nested: true }))
      : []),
  ]);
}

/** The row to show once `job` leaves the list. */
export function neighbour(jobs, job, expanded, grouped) {
  const at = groupRows(jobs, expanded, grouped).findIndex(
    (row) => row.job.url === job.url,
  );
  const rest = groupRows(
    jobs.filter((j) => j.url !== job.url),
    expanded,
    grouped,
  );
  return rest[Math.min(Math.max(at, 0), rest.length - 1)]?.job.url || "";
}

export function matchesDuration(job, choice) {
  if (choice === "all") return true;
  if (job.negotiation) return choice === "negotiation";
  if (job.uncertain) return choice === "both";
  return choice === "both" || choice === (job.fourMonths ? "confirmed" : "unknown");
}

export function includePersonal(jobs, records) {
  const known = new Set(jobs.map((job) => job.url));
  return jobs.concat(Object.values(records)
    .map((record) => record?.personal)
    .filter((job) => job && !known.has(job.url)));
}
