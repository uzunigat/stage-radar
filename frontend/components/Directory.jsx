import React, { useState } from "react";
import { fold } from "../text.mjs";
export default function Directory({ data }) {
  const [query, search] = useState("");
  const [only, toggle] = useState(false);
  const all = data.employers || [];
  const direct = all.filter((e) => e.board);
  const responding = direct.filter(
    (e) => data.status[e.board]?.[0] && !data.status[e.board]?.[1],
  );
  const rows = all
    .filter((e) => (!only || e.cyber) && fold(e.name).includes(fold(query)))
    .sort(
      (a, b) =>
        Number(b.cyber) - Number(a.cyber) || a.name.localeCompare(b.name),
    );
  return (
    <details className="external">
      <summary>
        Entreprises · {direct.length} sites directs ·{" "}
        {all.length - direct.length} autres employeurs repérés
      </summary>
      <p>
        {responding.length} sites directs disponibles ·{" "}
        {direct.filter((e) => e.cyber).length} spécialistes cyber ciblés. Les
        sites non testés seront vérifiés à la prochaine actualisation.
      </p>
      <div className="criteria">
        <input
          type="search"
          placeholder="Rechercher une entreprise"
          aria-label="Rechercher une entreprise"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <label>
          <input
            type="checkbox"
            checked={only}
            onChange={(e) => toggle(e.target.checked)}
          />
          Spécialistes cyber
        </label>
      </div>
      <ol className="directory">
        {rows.map((e) => {
          const status = data.status[e.board];
          return (
            <li key={e.board || "market:" + e.name}>
              <b>
                {e.name} {e.cyber && <em className="fixed">Cyber</em>}
              </b>
              <span>{e.kind}</span>
              <span>
                {!e.board
                  ? "Via agrégateur"
                  : !status
                    ? "Non testé"
                    : status[1]
                      ? "Indisponible"
                      : status[2] + " offre(s)"}
              </span>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
