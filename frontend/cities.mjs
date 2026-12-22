export function matchesCity(job, city) {
  if (city === "France entière") return true;
  if (city === "Île-de-France") return job.idf;
  return (job.cityName || job.city) === city;
}

export function cityCounts(jobs) {
  const groups = new Map();
  let missing = 0;
  for (const { cityName, point } of jobs) {
    if (!point || !cityName) {
      missing++;
      continue;
    }
    if (!groups.has(cityName)) groups.set(cityName, { name: cityName, point, count: 0 });
    groups.get(cityName).count++;
  }
  const cities = [...groups.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, "fr"),
  );
  const max = cities[0]?.count || 1;
  for (const city of cities) {
    city.weight = Math.log1p(city.count) / Math.log1p(max);
  }
  return { cities, missing };
}
