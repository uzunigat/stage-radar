import React, { useState, useEffect } from "react";
import OfferSummary, { extractTags } from "./OfferSummary";
function Reader({ j, prefs, save }) {
  const labels = (j) => j.labels || { [j.cat]: [] };
  const tags = j.tags ?? extractTags(j);
  const p = prefs[j.url] || {},
    update = (patch) =>
      save(j.url, { ...p, ...patch, snapshot: { ...j, tags, body: "" } });
  return (
    <article className="reader" id="reader" key={j.url} tabIndex={-1}>
      <section>
        <small>
          {j.archived && "Archivée · "}
          {Object.keys(labels(j)).join(" / ")} · {j.company}
        </small>
        <button
          aria-label="Favori"
          aria-pressed={!!p.star}
          onClick={() => update({ star: !p.star })}
        >
          {p.star ? "★" : "☆"}
        </button>
      </section>
      <OfferSummary job={j} tags={tags} />

      <section>
        <select
          aria-label="Suivi"
          value={p.state || ""}
          onChange={(e) => update({ state: e.target.value })}
        >
          <option value="">Non postulé</option>
          {["Envoyée", "Entretien", "Acceptée", "Refusée"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <button onClick={() => update({ hidden: !p.hidden })}>
          {p.hidden ? "Restaurer" : "Masquer"}
        </button>
        <a href={j.url} target="_blank" rel="noreferrer">
          Voir l’offre ↗
        </a>
      </section>
      <input
        aria-label="Notes"
        placeholder="Notes personnelles…"
        value={p.note || ""}
        onChange={(e) => update({ note: e.target.value })}
      />
      <h3>Missions et profil recherché</h3>
      <p>{j.body || "Consultez l’annonce pour les détails."}</p>
      <button
        className="back"
        onClick={() =>
          document.querySelector(".listing[aria-pressed=true]")?.focus()
        }
      >
        ↑ Retour à la liste
      </button>
    </article>
  );
}
const domains = {
  soprasteria: "soprasteria.com",
  theodo: "theodo.com",
  artefact: "artefact.com",
  dataiku: "dataiku.com",
  doctolib: "doctolib.fr",
  qonto: "qonto.com",
  scaleway: "scaleway.com",
  mirakl: "mirakl.com",
  devoteam: "devoteam.com",
  wavestone: "wavestone.com",
  backmarket: "backmarket.fr",
  pennylane: "pennylane.com",
  alan: "alan.com",
  "mistral.ai": "mistral.ai",
  contentsquare: "contentsquare.com",
  malt: "malt.fr",
  dashlane: "dashlane.com",
  palantir: "palantir.com",
  winamax: "winamax.fr",
};
function Logo({ company }) {
  const [failed, setFailed] = useState(false);
  const domain = domains[company.toLowerCase().replaceAll(" ", "")];
  const initials = company
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="logo" aria-hidden="true">
      {domain && !failed ? (
        <img
          loading="lazy"
          referrerPolicy="no-referrer"
          alt=""
          src={"https://" + domain + "/favicon.ico"}
          onError={() => setFailed(true)}
        />
      ) : (
        initials
      )}
    </span>
  );
}
export default function Results({ jobs, prefs, save }) {
  const [chosen, select] = useState("");
  const current = jobs.find((j) => j.url === chosen) || jobs[0];
  const list = React.useRef(null);
  useEffect(() => {
    list.current.scrollTop = 0;
  }, [jobs[0].url]);
  function choose(url) {
    select(url);
    if (window.matchMedia("(max-width: 800px)").matches)
      requestAnimationFrame(() => {
        const panel = document.getElementById("reader");
        panel?.focus({ preventScroll: true });
        panel?.scrollIntoView({ block: "start" });
      });
  }
  return (
    <div className="split">
      <div className="listings" ref={list} aria-label="Résultats">
        {jobs.map((j) => {
          const p = prefs[j.url] || {};
          const exact = j.months.length === 1;
          return (
            <button
              key={j.url}
              className="listing"
              aria-pressed={j.url === current.url}
              onClick={() => choose(j.url)}
            >
              <span className="company">
                <Logo company={j.company} />
                {j.company}
                <span className="score">
                  {j.rating
                    ? "★ " + j.rating.stars.toFixed(1).replace(".", ",") + "/5"
                    : "Non notée"}
                </span>
              </span>
              <b>{j.title}</b>
              <span>
                {j.city} · {j.start || "Début non précisé"}
              </span>
              <div className="badges">
                {j.checked && (
                  <em>{j.checkFailed ? "À revérifier" : "Source relue"}</em>
                )}
                {j.manual && <em>Repérée manuellement</em>}
                {j.cyberEmployer && <em className="fixed">Employeur cyber</em>}
                {!j.fourMonths ? (
                  <em>
                    {!j.body && !j.archived
                      ? "Durée à vérifier · description absente"
                      : "Durée non précisée"}
                  </em>
                ) : (
                  <em className={exact ? "fixed" : "range"}>
                    {exact ? "4" : j.months[0] + "–" + j.months.at(-1)} mois
                  </em>
                )}
                {j.archived ? (
                  <em>Archivée</em>
                ) : (
                  j.fresh && <em className="new">Nouvelle</em>
                )}
                {p.star && <em className="range">★ Favori</em>}
                {p.state && <em className="applied">{p.state}</em>}
              </div>
              <span>{(j.tags ?? extractTags(j)).slice(0, 3).join(" · ")}</span>
              {j.pay && <div>{j.pay}</div>}
            </button>
          );
        })}
      </div>
      <Reader j={current} prefs={prefs} save={save} />
    </div>
  );
}
