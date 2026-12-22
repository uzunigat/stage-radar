import React from "react";
import { DEFAULT_FILTERS } from "../settings.mjs";

const cats = ["Tous", "Informatique", "Cybersécurité", "IA & Data"];
const extra = ["age", "level", "cyberOnly", "discoveryOnly"];
const isSet = (filters) => (key) => filters[key] !== DEFAULT_FILTERS[key];

export default function Filters({ filters, setFilter, jobs, count }) {
  const { query, city, category, duration, age, level } = filters;
  const active = extra.filter(isSet(filters)).length;
  const cities = new Set([
    "France entière",
    "Île-de-France",
    // A remembered city stays selectable when its last offer is gone.
    city,
    ...jobs.map((j) => j.city).sort(),
  ]);
  const checkbox = (key, label) => (
    <label>
      <input
        type="checkbox"
        checked={filters[key]}
        onChange={(e) => setFilter({ [key]: e.target.checked })}
      />
      {label}
    </label>
  );
  return (
    <>
      <section className="search">
        <input
          type="search"
          aria-label="Recherche"
          placeholder="Poste, entreprise, compétence…"
          value={query}
          onChange={(e) => setFilter({ query: e.target.value })}
        />
        <select
          aria-label="Lieu"
          value={city}
          onChange={(e) => setFilter({ city: e.target.value })}
        >
          {[...cities].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Durée du stage"
          value={duration}
          onChange={(e) => setFilter({ duration: e.target.value })}
        >
          <option value="both">4 mois ou durée non précisée</option>
          <option value="confirmed">4 mois compatibles uniquement</option>
          <option value="unknown">Durée non précisée uniquement</option>
        </select>
      </section>
      {cats.map((c) => (
        <button
          key={c}
          className={category === c ? "chip active" : "chip"}
          aria-pressed={category === c}
          onClick={() => setFilter({ category: c })}
        >
          {c} · {count(c)}
        </button>
      ))}
      {Object.keys(filters).some(isSet(filters)) && (
        <button className="reset" onClick={() => setFilter(DEFAULT_FILTERS)}>
          Réinitialiser
        </button>
      )}
      <details className="filters">
        <summary>Plus de filtres{active > 0 && ` (${active})`}</summary>
        <div className="criteria">
          <select
            aria-label="Date de publication"
            value={age}
            onChange={(e) => setFilter({ age: e.target.value })}
          >
            <option value="">Toutes dates de publication</option>
            <option value="30">30 derniers jours</option>
            <option value="90">90 derniers jours</option>
          </select>
          <select
            aria-label="Niveau mentionné"
            value={level}
            onChange={(e) => setFilter({ level: e.target.value })}
          >
            <option value="">Tous niveaux</option>
            {[2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                Bac +{n}
              </option>
            ))}
            <option value="?">Niveau non détecté</option>
          </select>
          {checkbox("cyberOnly", "Employeurs spécialisés en cyber uniquement")}
          {checkbox("discoveryOnly", "Multi-employeurs uniquement")}
        </div>
      </details>
    </>
  );
}
