import React, { useState, useEffect } from "react";
import { rank, orders, ageDays, STALE_DAYS } from "./sort.mjs";
import { fold } from "./text.mjs";
import { TO_CHECK, isApplied, isDue } from "./triage.mjs";
import { DEFAULT_FILTERS, loadSettings, saveSettings } from "./settings.mjs";
import useOffers from "./useOffers";
import useTracking from "./useTracking";
import Directory from "./components/Directory";
import External from "./components/External";
import Filters from "./components/Filters";
import Results from "./components/Results";
import Sources from "./components/Sources";
import RefreshStatus from "./components/RefreshStatus";
const labels = (j) => j.labels || { [j.cat]: [] };
const matches = (values = [], choice) =>
  !choice ||
  (choice === "?" ? !values.length : values.includes(Number(choice)));
export default function App() {
  const { data, busy, error, events, refresh } = useOffers();
  const tracking = useTracking();
  const prefs = tracking.records;
  const [settings, setSettings] = useState(loadSettings);
  const { dark, order, filters } = settings;
  const { query, city, category, duration, age, level } = filters;
  const [tab, setTab] = useState(0),
    [fresh, setFresh] = useState(false);
  useEffect(() => saveSettings(settings), [settings]);
  const configure = (patch) => setSettings((prev) => ({ ...prev, ...patch }));
  const setFilter = (patch) =>
    setSettings((prev) => ({ ...prev, filters: { ...prev.filters, ...patch } }));
  const { jobs, status } = data;
  const failed = Object.values(status).filter((s) => s[1]).length;
  const urls = new Set(jobs.map((j) => j.url));
  const archived = Object.values(prefs)
    .filter((p) => p?.snapshot && !urls.has(p.snapshot.url))
    .map((p) => ({ ...p.snapshot, archived: true }));
  const show = (index, recent = false) => {
    setFilter(DEFAULT_FILTERS);
    setTab(index);
    setFresh(recent);
  };
  const words = fold(query).split(/\s+/);
  const filtered = [...jobs, ...archived].filter((j) => {
    const text = fold(
      [j.title, j.company, j.city, ...Object.keys(labels(j)), j.body].join(" "),
    );
    return (
      (!filters.cyberOnly || j.cyberEmployer) &&
      (!filters.discoveryOnly || j.market) &&
      (duration === "both" ||
        (duration === "confirmed" ? j.fourMonths : !j.fourMonths)) &&
      matches(j.levels, level) &&
      (city === "France entière" ||
        (city === "Île-de-France" ? j.idf : j.city === city)) &&
      words.every((w) => text.includes(w))
    );
  });
  // Age only narrows discovery: a favorite or an application never disappears with time.
  const recentEnough = (j) => !age || !(ageDays(j.date) > Number(age));
  const inTab = (j, index) => {
    const p = prefs[j.url] || {};
    return [
      !j.archived && !p.hidden && recentEnough(j),
      p.star,
      p.state === TO_CHECK,
      isApplied(p),
      p.hidden,
    ][index];
  };
  const base = filtered.filter(
    (j) => inTab(j, tab) && (!fresh || (!j.archived && j.fresh)),
  );
  const byCat = (c) => base.filter((j) => c === "Tous" || labels(j)[c]);
  const totals = filtered.filter(
    (j) => category === "Tous" || labels(j)[category],
  );
  const stats = [
    ["Offres", 0, false],
    ["Nouveautés", 0, true],
    ["Favoris", 1, false],
    [TO_CHECK, 2, false],
    ["Candidatures", 3, false],
    ["Masquées", 4, false],
  ];
  const visible = rank(byCat(category), order);
  const due = Object.values(prefs).filter((p) => isDue(p)).length;
  return (
    <main className={dark ? "dark" : ""}>
      <div className="wrap">
        <header>
          <strong>
            <i /> StageRadar
          </strong>
          <button onClick={() => configure({ dark: !dark })}>
            {dark ? "☀ Clair" : "☾ Sombre"}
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
          showOffers={(recent) => show(0, recent)}
        />
        {due > 0 && (
          <p className="due" role="status">
            {due} relance{due > 1 ? "s" : ""} à faire.{" "}
            <button onClick={() => show(3)}>Voir les candidatures</button>
          </p>
        )}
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
        <Filters
          filters={filters}
          setFilter={setFilter}
          jobs={jobs}
          count={(c) => byCat(c).length}
        />
        <section>
          <b>
            {visible.length} offre{visible.length !== 1 ? "s" : ""}
          </b>
          <select
            aria-label="Trier les offres"
            value={order}
            onChange={(e) => configure({ order: e.target.value })}
          >
            {Object.entries(orders).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </section>
        {age && tab === 0 && (
          <p className="hint">
            Les offres sans date de publication restent affichées.
          </p>
        )}
        {(order === "recommended" || order === "diverse") && (
          <p className="hint">
            Offres de plus de {STALE_DAYS} jours en fin de liste.
          </p>
        )}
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
        {tracking.error && (
          <p role="alert">
            {tracking.ready
              ? "Suivi non enregistré. Nouvel essai automatique, gardez cette page ouverte."
              : "Suivi inaccessible. Relancez npm run dev, puis rechargez la page."}
          </p>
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
              <button onClick={() => show(0)}>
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
          <Results
            jobs={visible}
            prefs={prefs}
            save={tracking.save}
            ready={tracking.ready}
            grouped={tab === 0}
          />
        )}
        <Directory data={data} />
        <External duration={duration} city={city} cat={category} q={query} />
        <Sources data={data} />
      </div>
    </main>
  );
}
