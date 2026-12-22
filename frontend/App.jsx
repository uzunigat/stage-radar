import React, { useState, useEffect } from "react";
import { rank, orders, ageDays, STALE_DAYS } from "./sort.mjs";
import { fold } from "./text.mjs";
import CityMap from "./components/CityMap";
import { matchesCity } from "./cities.mjs";
import AddOffer from "./components/AddOffer";
import { matchesDuration, includePersonal, TO_CHECK, isApplied, isDue } from "./triage.mjs";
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
  const { status } = data;
  const jobs = includePersonal(data.jobs, prefs);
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
  const allJobs = [...jobs, ...archived];
  const nationwide = allJobs.filter((j) => {
    const text = fold(
      [j.title, j.company, j.city, ...Object.keys(labels(j)), j.body].join(" "),
    );
    return (
      (!filters.cyberOnly || j.cyberEmployer) &&
      (!filters.discoveryOnly || j.market) &&
      matchesDuration(j, duration) &&
      matches(j.levels, level) &&
      words.every((w) => text.includes(w))
    );
  });
  // Older saved filters can contain a feed label like "Paris, France".
  const selectedCity = allJobs.find((j) => j.city === city)?.cityName || city;
  const filtered = nationwide.filter((j) => matchesCity(j, selectedCity));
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
  const inView = (j) => inTab(j, tab) && (!fresh || (!j.archived && j.fresh));
  const inCategory = (j) => category === "Tous" || labels(j)[category];
  const base = filtered.filter(inView);
  const byCat = (c) => base.filter((j) => c === "Tous" || labels(j)[c]);
  const totals = filtered.filter(inCategory);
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
          <div className="themes" role="group" aria-label="Thème">
            {[false, true].map((night) => (
              <button
                key={String(night)}
                aria-pressed={dark === night}
                onClick={() => configure({ dark: night })}
              >
                {night ? "☾ Sombre" : "☀ Clair"}
              </button>
            ))}
          </div>
        </header>
        <section>
          <h1>Recherche de stages</h1>
          <div className="offer-actions">
            <AddOffer
              disabled={!tracking.ready || busy}
              add={(job) => {
                if (urls.has(job.url)) return false;
                tracking.save(job.url, {
                  ...prefs[job.url],
                  personal: job,
                  star: true,
                  hidden: false,
                });
                show(1);
                if (job.negotiation) setFilter({ duration: "negotiation" });
                return true;
              }}
            />
            <button className="primary" disabled={busy} onClick={refresh}>
              {busy ? "Recherche en cours…" : "↻  Actualiser les offres"}
            </button>
          </div>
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
            show(0, recent);
            setFilter({ duration: "all" });
          }}
        />
        {due > 0 && (
          <p className="due" role="status">
            {due} relance{due > 1 ? "s" : ""} à faire.{" "}
            <button onClick={() => show(3)}>Voir les candidatures</button>
          </p>
        )}
        <nav className="stats" aria-label="Suivi des offres">
          {stats.map(([label, index, recent]) => (
            <button
              key={label}
              aria-pressed={tab === index && fresh === recent}
              onClick={() => {
                setTab(index);
                setFresh(recent);
              }}
            >
              {label}
              <b>
                {busy && !jobs.length
                  ? "…"
                  : totals.filter(
                      (j) => inTab(j, index) && (!recent || j.fresh),
                    ).length}
              </b>
            </button>
          ))}
        </nav>
        <Filters
          filters={{ ...filters, city: selectedCity }}
          setFilter={setFilter}
          jobs={allJobs}
          mapOpen={settings.mapOpen}
          toggleMap={() => configure({ mapOpen: !settings.mapOpen })}
          count={(c) => byCat(c).length}
        />
        {settings.mapOpen && (
          <CityMap
            jobs={nationwide.filter((j) => inView(j) && inCategory(j))}
            city={selectedCity}
            select={(city) => setFilter({ city })}
          />
        )}
        <section className="result-bar">
          <b aria-live="polite">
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
        {duration === "negotiation" && (
          <p className="hint">La durée annoncée ne comprend pas 4 mois. Demandez à l’employeur si une adaptation est possible.</p>
        )}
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
            {failed} {failed === 1 ? "source indisponible" : "sources indisponibles"} · Certaines offres peuvent être expirées.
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
        <External duration={duration} city={selectedCity} cat={category} q={query} />
        <Sources data={data} />
      </div>
    </main>
  );
}
