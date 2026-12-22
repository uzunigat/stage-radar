import test from "node:test";
import assert from "node:assert/strict";
import { compare, monthly, startKey } from "../frontend/sort.mjs";
test("monthly amounts, minimum and missing pay", () => {
  assert.equal(monthly("1 200 € brut par mois"), 1200);
  assert.equal(monthly("800 à 950 € par mois"), 800);
  assert.equal(monthly("4,35 €/h"), 0);
  assert.equal(monthly(null), 0);
});
test("start dates", () => {
  assert.equal(startKey("1er avril 2027"), 20270401);
  assert.equal(startKey("Dès que possible"), 0);
  assert.equal(startKey("12/02/2027"), 20270212);
  assert.equal(startKey("avril"), Infinity);
});
test("orders", () => {
  const a = { months: [4], url: "a", date: "2026-01-03" };
  const b = {
    months: [4, 5, 6],
    url: "b",
    date: "2026-03-05",
    rating: { stars: 4 },
    start: "June 2027",
    pay: "980 €/mois",
  };
  for (const order of ["recommended", "exact"])
    assert.ok(compare(order)(a, b) < 0);
  for (const order of ["pay", "rating", "recent", "start"])
    assert.ok(compare(order)(a, b) > 0);
});
import { rank } from "../frontend/sort.mjs";
test("specialists first, then cyber roles, rotating employers within each tier", () => {
  const rows = ["A", "A", "B", "C", "D"].map((company, i) => ({
    company,
    months: [4],
    url: String(i),
    cyberEmployer: i < 3,
    cat: i === 4 ? "Cybersécurité" : "Informatique",
  }));
  assert.deepEqual(
    rank(rows, "recommended").map((j) => j.url),
    ["0", "2", "1", "4", "3"],
  );
  assert.deepEqual(
    rank(rows, "diverse").map((j) => j.url),
    ["0", "2", "3", "4", "1"],
  );
});
test("confirmed ranges ahead of unknown even at a cyber employer", () => {
  const rows = [
    { company: "A", url: "a", months: [], cyberEmployer: true },
    { company: "B", url: "b", months: [4, 5, 6] },
  ];
  for (const order of ["recommended", "exact", "diverse"])
    assert.equal(rank(rows, order)[0].url, "b");
});
