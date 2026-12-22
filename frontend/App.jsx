import React, { useState } from "react";
import { rank, orders } from "./sort.mjs";
import { fold } from "./text.mjs";
import useOffers from "./useOffers";
import Directory from "./components/Directory";
import External from "./components/External";
import Results from "./components/Results";
import Sources from "./components/Sources";
import RefreshStatus from "./components/RefreshStatus";
const cats = ["Tous", "Informatique", "Cybersécurité", "IA & Data"];
export default function App() {
  const { data, busy, error, events, refresh } = useOffers();
  const [query, setQuery] = useState(""),
    [city, setCity] = useState("France entière"),
    [category, setCategory] = useState("Tous"),
    [tab, setTab] = useState(0);
  const [prefs, setPrefs] = useState(() =>
    JSON.parse(localStorage.radar || "{}"),
  );
  function save(key, value) {
    const next = { ...prefs, [key]: value };
    localStorage.radar = JSON.stringify(next);
    setPrefs(next);
  }
  const { jobs, status } = data;
  const failed = Object.values(status).filter((s) => s[1]).length;
  const archived = Object.values(prefs)
    .filter((p) => p?.snapshot && !jobs.some((j) => j.url === p.snapshot.url))
    .map((p) => ({ ...p.snapshot, archived: true }));
  const labels = (j) => j.labels || { [j.cat]: [] };
  const [level, setLevel] = useState(""),
    [fresh, setFresh] = useState(false);
  const matches = (values = [], choice) =>
    !choice ||
    (choice === "?" ? !values.length : values.includes(Number(choice)));
  const reset = () => {
    setDuration("both");
    setCyberOnly(false);
    setDiscoveryOnly(false);
    setQuery("");
    setCity("France entière");
    setCategory("Tous");
    setLevel("");
    setFresh(false);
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
      fold(query)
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
  const selected = byCat(category);
  const totals = filtered.filter(
    (j) => category === "Tous" || labels(j)[category],
  );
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
          <button className="primary" disabled={busy} onClick={refresh}>
            {busy ? "Recherche en cours…" : "↻  Actualiser les offres"}
          </button>
        </section>
        <RefreshStatus
          data={data}
          busy={busy}
          error={error}
          events={events}
          failed={failed}
          prefs={prefs}
          shown={visible.length}
          showOffers={(recent) => {
            reset();
            setTab(0);
            setFresh(recent);
          }}
        />
        <div className="stats">
          {stats.map(([label, index, recent]) => (
            <button
              key={label}
              aria-pressed={tab === index && fresh === recent}
              onClick={() => {
                setTab(index);
                setFresh(recent);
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
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="Lieu"
            value={city}
            onChange={(e) => setCity(e.target.value)}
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
              setTab(0);
              setCategory("Cybersécurité");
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
            className={category === c ? "chip active" : "chip"}
            onClick={() => {
              setCategory(c);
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
            onChange={(e) => setLevel(e.target.value)}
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
                  setTab(0);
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
        <External duration={duration} city={city} cat={category} q={query} />
        <Sources data={data} />
      </div>
    </main>
  );
}
