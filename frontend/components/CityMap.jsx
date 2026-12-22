import React, { useEffect, useRef } from "react";
import L from "leaflet";
import departments from "../departments.json";
import { cityCounts } from "../cities.mjs";

const country = "France entière";
const overview = (map) =>
  map.fitBounds([[41.3, -5.2], [51.2, 9.7]], { padding: [18, 18], animate: false });

export default function CityMap({ jobs, city, select }) {
  const container = useRef(null);
  const instance = useRef(null);
  const { cities, missing } = cityCounts(jobs);
  const choose = (name) => select(name === city ? country : name);

  useEffect(() => {
    const map = L.map(container.current, {
      zoomSnap: 0.1, maxZoom: 13, minZoom: 3, scrollWheelZoom: false,
      maxBounds: [[36, -14], [56, 20]], attributionControl: false,
    });
    instance.current = map;
    L.geoJSON(departments, {
      interactive: false,
      style: { className: "department", weight: 0.8, fillOpacity: 1 },
    }).addTo(map);
    overview(map);
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
      overview(map);
    });
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      map.remove();
    };
  }, []);

  useEffect(() => {
    const map = instance.current;
    const markers = L.layerGroup().addTo(map);
    let active;
    for (const { name, point, count, weight } of [...cities].reverse()) {
      const current = name === city;
      const marker = L.circleMarker(point, {
        radius: 5 + weight * 10,
        className: current ? "city-dot chosen" : "city-dot",
        weight: current ? 3 : 1,
        fillOpacity: 0.18 + weight * 0.8,
        bubblingMouseEvents: false,
      }).addTo(markers);
      const label = document.createElement("b");
      label.textContent = name + " · " + count;
      marker.bindTooltip(label, { permanent: current, direction: "top", offset: [0, -10] });
      marker.on("click", () => choose(name));
      if (current) active = marker;
    }
    active?.bringToFront();
    const selected = cities.find((c) => c.name === city);
    if (selected && !map.getBounds().contains(selected.point)) map.panTo(selected.point);
    return () => markers.remove();
  }, [cities, city, select]);

  return (
    <article className="city-map" aria-label="Offres par ville">
      <div className="map-heading">
        <h2>Offres par ville</h2>
        <button onClick={() => { select(country); overview(instance.current); }}>
          {city === country ? "Recentrer" : "× " + city + " · France entière"}
        </button>
      </div>
      <div className="map-layout">
        <div ref={container} className="france-map" aria-label="Carte de France métropolitaine" />
        <div className="city-list">
          {cities.length === 0 && <p>Aucune offre localisée avec ces filtres.</p>}
          {cities.map(({ name, count, weight }) => (
            <button key={name} aria-pressed={name === city} onClick={() => choose(name)}>
              <span>{name}</span>
              <b>{count}</b>
              <span aria-hidden="true" style={{ width: weight * 100 + "%" }} />
            </button>
          ))}
        </div>
      </div>
      <div className="map-caption">
        <span>Peu d’offres <span className="map-scale" /> Beaucoup</span>
        <span>{missing > 0 && missing + (missing === 1 ? " offre hors carte · " : " offres hors carte · ")}France métropolitaine ·{" "}
          <a href="https://geo.api.gouv.fr/" target="_blank" rel="noreferrer">API Géo</a>{" · "}
          <a href="https://github.com/gregoiredavid/france-geojson" target="_blank" rel="noreferrer">IGN · France GeoJSON</a>{" · "}
          <a href="https://leafletjs.com/" target="_blank" rel="noreferrer">Leaflet</a>
        </span>
      </div>
    </article>
  );
}
