import OfferSummary, { extractTags } from "./OfferSummary";
import { rank, orders } from "./sort.mjs";
import External from "./External";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const cats = ["Tous", "Informatique", "Cybersécurité", "IA & Data"];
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
function App() {
  const [data, set] = useState({ jobs: [], sources: {}, status: {} }),
    [busy, B] = useState(false),
    [error, E] = useState(false);
  const [q, Q] = useState(""),
    [city, C] = useState("France entière"),
    [cat, K] = useState("Tous"),
    [tab, T] = useState(0);
  const [prefs, P] = useState(() => JSON.parse(localStorage.radar || "{}"));
  function save(key, value) {
    const next = { ...prefs, [key]: value };
    localStorage.radar = JSON.stringify(next);
    P(next);
  }
  const [events, updateEvents] = useState([]);
  async function load(refresh) {
    updateEvents([]);
    B(true);
    E(false);
    try {
      const res = await fetch(
        refresh ? "/refresh" : "/api",
        refresh ? { method: "POST", headers: { "X-Radar": "1" } } : {},
      );
      if (!res.ok) throw Error();
      if (!refresh) {
        set(await res.json());
        return;
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) throw Error("Incomplete refresh");
        const lines = (buffer + value).split("\n");
        buffer = lines.pop();
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.result) {
            set(event.result);
            return;
          }
          updateEvents((prev) => [...prev, event]);
        }
      }
    } catch {
      E(true);
    } finally {
      B(false);
    }
  }
  useEffect(() => {
    load(false);
  }, []);
  const { jobs, status, sources } = data;
  const failed = Object.values(status).filter((s) => s[1]).length;
  const archived = Object.values(prefs)
    .filter((p) => p?.snapshot && !jobs.some((j) => j.url === p.snapshot.url))
    .map((p) => ({ ...p.snapshot, archived: true }));
  const waiting = Object.keys(sources).filter(
    (name) => !events.some((e) => e.name === name),
  );
  const labels = (j) => j.labels || { [j.cat]: [] };
  const [level, L] = useState(""),
    [fresh, F] = useState(false);
  const matches = (values = [], choice) =>
    !choice ||
    (choice === "?" ? !values.length : values.includes(Number(choice)));
  const reset = () => {
    setDuration("both");
    setCyberOnly(false);
    setDiscoveryOnly(false);
    Q("");
    C("France entière");
    K("Tous");
    L("");
    F(false);
  };
  const [duration, setDuration] = useState("both");
  const [cyberOnly, setCyberOnly] = useState(false);
  const [discoveryOnly, setDiscoveryOnly] = useState(false);
  const filtered = [...jobs, ...archived].filter((j) => {
    return (
      (!cyberOnly || j.cyberEmployer) &&
      (!discoveryOnly || j.market) &&
      (duration === "both" ||
        (duration === "confirmed" ? j.fourMonths : !j.fourMonths)) &&
      matches(j.levels, level) &&
      (city === "France entière" ||
        (city === "Île-de-France" ? j.idf : j.city === city)) &&
      fold(q)
        .split(/\s+/)
        .every((w) =>
          fold(
            [
              j.title,
              j.company,
              j.city,
              ...Object.keys(labels(j)),
              j.body,
            ].join(" "),
          ).includes(w),
        )
    );
  });
  const inTab = (j, index) => {
    const p = prefs[j.url] || {};
    return [!j.archived && !p.hidden, p.star, p.state, p.hidden][index];
  };
  const base = filtered.filter(
    (j) => inTab(j, tab) && (!fresh || (!j.archived && j.fresh)),
  );
  const byCat = (c) => base.filter((j) => c === "Tous" || labels(j)[c]);
  const selected = byCat(cat);
  const totals = filtered.filter((j) => cat === "Tous" || labels(j)[cat]);
  const stats = [
    ["Offres", 0, false],
    ["Nouveautés", 0, true],
    ["Favoris", 1, false],
    ["Candidatures", 2, false],
    ["Masquées", 3, false],
  ];
  const [order, setOrder] = useState("recommended");
  const visible = rank(selected, order);
  const cyberMatches = jobs.filter(
    (j) => j.fourMonths && labels(j)["Cybersécurité"] && !prefs[j.url]?.hidden,
  );
  const newlyFound = jobs.filter((j) => j.fresh);
  const missingDescriptions = data.diagnostics?.JobShift?.missing || 0;
  const duplicates =
    Object.values(status).reduce((sum, row) => sum + row[2], 0) -
    jobs.filter((j) => !j.manual).length;
  return (
    <main className={prefs.dark ? "dark" : ""}>
      <div className="wrap">
        <header>
          <strong>
            <i /> StageRadar
          </strong>
          <button onClick={() => save("dark", !prefs.dark)}>
            {prefs.dark ? "☀ Clair" : "☾ Sombre"}
          </button>
        </header>
        <section>
          <div>
            <small>FRANCE &nbsp; / &nbsp; TECH</small>
            <h1>Recherche de stages</h1>
          </div>
          <button
            className="primary"
            disabled={busy}
            onClick={() => load(true)}
          >
            {busy ? "Recherche en cours…" : "↻  Actualiser les offres"}
          </button>
        </section>
        {(busy || events.length > 0) && (
          <article className="progress" role="status">
            <b>
              {busy
                ? Object.keys(sources).length
                  ? "Actualisation en cours"
                  : "Chargement des offres locales…"
                : error
                  ? "Actualisation interrompue"
                  : failed === events.length
                    ? "Échec de l’actualisation"
                    : "Actualisation terminée"}
            </b>
            {Object.keys(sources).length > 0 && (
              <>
                <progress
                  aria-label="Sources traitées"
                  value={events.length}
                  max={Object.keys(sources).length}
                />
                <span>
                  {events.length} / {Object.keys(sources).length} sources
                  traitées · {events.filter((e) => e.error).length} en échec ·{" "}
                  {events.reduce((sum, e) => sum + e.count, 0)} offres reçues
                  avant dédoublonnage
                </span>
                {!busy && !error && failed < events.length && (
                  <div className="report">
                    <b>
                      {newlyFound.length
                        ? newlyFound.length + " nouvelle(s) offre(s)"
                        : "Aucune nouvelle offre"}
                    </b>
                    <p>
                      {jobs.filter((j) => j.fourMonths).length} compatibles avec
                      4 mois · {jobs.filter((j) => !j.fourMonths).length} sans
                      durée détectée · {duplicates} doublons écartés ·{" "}
                      {visible.length} affichées
                    </p>
                    <p>
                      Recherche web cyber ·{" "}
                      {Object.entries(status)
                        .filter(([n]) => n.endsWith(" · cyber"))
                        .map(
                          ([n, s]) =>
                            n.split(" ·")[0] +
                            " " +
                            (s[1] ? "indisponible" : s[2] + " résultat(s)"),
                        )
                        .join(" · ")}
                    </p>
                    <p>
                      Liens suivis ·{" "}
                      {Object.keys(status)
                        .filter((n) => n.startsWith("Suivi ·"))
                        .map(
                          (n) =>
                            n.slice(8) +
                            " (" +
                            (status[n][1]
                              ? "à vérifier"
                              : status[n][2]
                                ? "durée retrouvée"
                                : "retirée") +
                            ")",
                        )
                        .join(" · ")}
                    </p>
                    {missingDescriptions > 0 && (
                      <p>
                        JobShift · {missingDescriptions} annonces sans
                        description. Vérifiez la durée sur le site de
                        l’employeur.
                      </p>
                    )}
                    {newlyFound.some((j) => !prefs[j.url]?.hidden) && (
                      <button
                        onClick={() => {
                          reset();
                          T(0);
                          F(true);
                        }}
                      >
                        Afficher les nouveautés
                      </button>
                    )}
                    <button
                      onClick={() => {
                        reset();
                        T(0);
                      }}
                    >
                      Voir toutes les offres non masquées
                    </button>
                  </div>
                )}
                {busy && (
                  <p>
                    {waiting.length
                      ? "Restent à traiter · " +
                        waiting.slice(0, 6).join(", ") +
                        (waiting.length > 6
                          ? " et " + (waiting.length - 6) + " autres"
                          : "")
                      : "Enregistrement des résultats…"}
                  </p>
                )}
                {busy && jobs.length > 0 && (
                  <span>Les résultats précédents restent visibles.</span>
                )}
              </>
            )}
          </article>
        )}
        <div className="stats">
          {stats.map(([label, index, recent]) => (
            <button
              key={label}
              aria-pressed={tab === index && fresh === recent}
              onClick={() => {
                T(index);
                F(recent);
              }}
            >
              <b>
                {busy && !jobs.length
                  ? "…"
                  : totals.filter(
                      (j) => inTab(j, index) && (!recent || j.fresh),
                    ).length}
              </b>
              {label}
            </button>
          ))}
        </div>
        <section className="search">
          <input
            type="search"
            aria-label="Recherche"
            placeholder="Poste, entreprise, compétence…"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          <select
            aria-label="Lieu"
            value={city}
            onChange={(e) => C(e.target.value)}
          >
            {[
              ...new Set([
                "France entière",
                "Île-de-France",
                ...jobs.map((j) => j.city).sort(),
              ]),
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </section>
        {cyberMatches.length > 0 && (
          <button
            className="chip"
            onClick={() => {
              reset();
              T(0);
              K("Cybersécurité");
              setDuration("confirmed");
              setOrder("recommended");
            }}
          >
            Cybersécurité · 4 mois possibles ({cyberMatches.length})
          </button>
        )}
        {cats.map((c) => (
          <button
            key={c}
            className={cat === c ? "chip active" : "chip"}
            onClick={() => {
              K(c);
            }}
          >
            {c} · {byCat(c).length}
          </button>
        ))}
        <div className="criteria">
          <select
            aria-label="Durée du stage"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
          >
            <option value="both">4 mois ou durée non précisée</option>
            <option value="confirmed">4 mois compatibles uniquement</option>
            <option value="unknown">Durée non précisée uniquement</option>
          </select>
          <label>
            <input
              type="checkbox"
              checked={cyberOnly}
              onChange={(e) => setCyberOnly(e.target.checked)}
            />
            Employeurs spécialisés en cyber uniquement
          </label>
          <label>
            <input
              type="checkbox"
              checked={discoveryOnly}
              onChange={(e) => setDiscoveryOnly(e.target.checked)}
            />
            Multi-employeurs uniquement
          </label>
          <select
            aria-label="Niveau mentionné"
            value={level}
            onChange={(e) => L(e.target.value)}
          >
            <option value="">Tous niveaux</option>
            {[2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                Bac +{n}
              </option>
            ))}
            <option value="?">Niveau non détecté</option>
          </select>
          <button onClick={reset}>Réinitialiser</button>
        </div>
        <section>
          <b>
            {visible.length} offre{visible.length !== 1 ? "s" : ""}
          </b>
          <select
            aria-label="Trier les offres"
            value={order}
            onChange={(e) => setOrder(e.target.value)}
          >
            {Object.entries(orders).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </section>
        {order === "pay" && (
          <p className="hint">
            Minimum mensuel annoncé, sans conversion brut/net. Autres montants
            en fin de liste.
          </p>
        )}
        {order === "start" && (
          <p className="hint">
            Disponibilité immédiate, puis dates avec année. Dates incomplètes en
            dernier.
          </p>
        )}
        {error && (
          <p role="alert">Serveur inaccessible. Relancez npm run dev.</p>
        )}
        {!busy && failed > 0 && (
          <p role="alert">
            {failed} sources indisponibles. Les offres conservées peuvent être
            expirées.
          </p>
        )}
        {!busy && !visible.length && (
          <article className="empty">
            <i />
            <h2>
              {busy
                ? "Recherche en cours…"
                : jobs.length
                  ? "Aucun résultat avec ces filtres"
                  : "Aucune offre enregistrée"}
            </h2>
            {jobs.length ? (
              <button
                onClick={() => {
                  reset();
                  T(0);
                }}
              >
                Voir les stages en France
              </button>
            ) : (
              <span>
                Utilisez « Actualiser les offres » pour consulter les sites de
                recrutement.
              </span>
            )}
          </article>
        )}
        {visible.length > 0 && (
          <Results jobs={visible} prefs={prefs} save={save} />
        )}
        <Directory data={data} />
        <External duration={duration} city={city} cat={cat} q={q} />
        <details>
          <summary>
            Sources de recrutement ({Object.keys(sources).length})
          </summary>
          <p>
            Recherche multi-employeurs ·{" "}
            {Object.keys(sources)
              .filter((n) => sources[n] === "Multi-employeurs")
              .join(", ")}
          </p>
          {data.disabled?.length > 0 && (
            <p>
              Non configuré · {data.disabled.join(", ")} (identifiants requis,
              voir README.md)
            </p>
          )}
          {Object.entries(sources).map(([name, type]) => {
            const [date, err, n] = status[name] || [];
            return (
              <p key={name}>
                {name} · {type} —{" "}
                {date
                  ? n + " offre(s) · " + date + " UTC"
                  : "Jamais synchronisé"}{" "}
                {date &&
                  data.diagnostics?.[name] &&
                  " · " +
                    data.diagnostics[name].candidates +
                    " examinées, " +
                    data.diagnostics[name].missing +
                    " sans description"}
                {err && " · " + err}
              </p>
            );
          })}
        </details>
      </div>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);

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
function Results({ jobs, prefs, save }) {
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

function Directory({ data }) {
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
