import test from "node:test";
import assert from "node:assert/strict";
import { ageDays, isStale, rank } from "../frontend/sort.mjs";
import {
  changeState,
  matchesDuration, includePersonal,
  groupRows,
  isApplied,
  isDue,
  neighbour,
} from "../frontend/triage.mjs";

const now = new Date("2026-12-22T12:00:00Z");
const job = (company, url, extra) => ({ company, url, months: [4], ...extra });

test("stale offers go last, undated offers do not", () => {
  assert.equal(ageDays("", now), null);
  assert.equal(ageDays("2026-12-12", now), 10);
  assert.equal(isStale({ date: "2026-09-23" }, now), false);
  assert.equal(isStale({ date: "2026-09-22" }, now), true);
  const rows = [
    job("A", "old", { date: "2022-03-01", cyberEmployer: true }),
    job("B", "undated", { months: [] }),
    job("C", "recent", { date: "2026-12-01", months: [] }),
  ];
  for (const order of ["recommended", "diverse"])
    assert.equal(rank(rows, order, now).at(-1).url, "old");
});

const jobs = [job("Wave", "w1"), job("B", "b"), job("wave", "w2")];
const urls = (rows) => rows.map((r) => r.job.url);
test("grouping by employer", () => {
  const closed = groupRows(jobs, new Set());
  assert.deepEqual(urls(closed), ["w1", "b"]);
  assert.equal(closed[0].others, 1);
  assert.deepEqual(urls(groupRows(jobs, new Set(["wave"]))), ["w1", "w2", "b"]);
  assert.deepEqual(urls(groupRows(jobs, new Set(), false)), ["w1", "b", "w2"]);
  const hidden = ["x", "y"].map((u) => job("Employeur confidentiel", u));
  assert.equal(groupRows(hidden, new Set()).length, 2);
});
test("next offer after hiding one", () => {
  assert.equal(neighbour(jobs, jobs[0], new Set(), true), "b");
  assert.equal(neighbour(jobs, jobs[2], new Set(), false), "b");
  assert.equal(neighbour([jobs[0]], jobs[0], new Set(), true), "");
});
test("application dates and reminders", () => {
  const sent = changeState({}, "Envoyée", new Date(2026, 11, 22));
  assert.deepEqual(sent, {
    state: "Envoyée",
    applied: "2026-12-22",
    followUp: "2027-01-05",
  });
  assert.deepEqual(changeState(sent, "Envoyée"), { state: "Envoyée" });
  assert.equal(isDue(sent, "2027-01-04"), false);
  assert.equal(isDue(sent, "2027-01-05"), true);
  assert.equal(isDue({ ...sent, state: "Refusée" }, "2027-02-01"), false);
  assert.equal(isApplied({ state: "À vérifier" }), false);
});

test("duration groups separate negotiation from unknown and confirmed", () => {
  const jobs = [{fourMonths:true}, {fourMonths:false}, {negotiation:true}];
  for (const [choice, indexes] of Object.entries({
    both:[0,1], confirmed:[0], unknown:[1], negotiation:[2], all:[0,1,2],
  })) {
    assert.deepEqual(jobs.filter(j => matchesDuration(j,choice)), indexes.map(i => jobs[i]));
  }
});

test("personal offers survive refresh without duplicating live listings", () => {
  const personal = {url:"https://example.org/job",body:"IAM"};
  const records = {[personal.url]:{personal,star:false}};
  const live = {...personal,body:"SOC"};
  assert.deepEqual(includePersonal([live],records),[live]);
  assert.deepEqual(includePersonal([],records),[personal]);
});
