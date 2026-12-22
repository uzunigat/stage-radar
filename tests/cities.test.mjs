import test from "node:test";
import assert from "node:assert/strict";
import { cityCounts, matchesCity } from "../frontend/cities.mjs";

test("city counts and selection use the same normalized labels", () => {
  const paris = { city: "Paris", cityName: "Paris", point: [48.86, 2.35], idf: true };
  const jobs = [
    paris, { ...paris, city: "Paris, France" },
    { cityName: "Lyon", point: [45.76, 4.84] }, { city: "France" },
  ];
  const { cities, missing } = cityCounts(jobs);
  assert.equal(missing, 1);
  assert.deepEqual(cities.map(c => c.count), [2, 1]);
  assert.ok(cities[0].weight > cities[1].weight);
  for (const { name, count } of cities) {
    assert.equal(jobs.filter(j => matchesCity(j, name)).length, count);
  }
  assert.equal(jobs.filter(j => matchesCity(j, "France entière")).length, 4);
  assert.equal(jobs.filter(j => matchesCity(j, "Île-de-France")).length, 2);
  assert.deepEqual(cityCounts([]), { cities: [], missing: 0 });
});
