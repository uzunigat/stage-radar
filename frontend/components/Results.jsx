import React, { useState, useEffect } from "react";
import OfferSummary, { extractTags, score } from "./OfferSummary";
import {
  APPLIED,
  TO_CHECK,
  changeState,
  companyKey,
  groupRows,
  isApplied,
  isDue,
  neighbour,
} from "../triage.mjs";
function Reader({ j, prefs, update, ready }) {
  const p = prefs[j.url] || {};
  return (
    <article className="reader" id="reader" key={j.url} tabIndex={-1}>
      <OfferSummary job={j}>
        <button
          aria-label="Favori"
          title="Favori (F)"
          disabled={!ready}
          aria-pressed={!!p.star}
          onClick={() => update({ star: !p.star })}
        >
          {p.star ? "★" : "☆"}
        </button>
      </OfferSummary>

      <section>
        <select
          aria-label="Suivi"
          disabled={!ready}
          value={p.state || ""}
          onChange={(e) => update(changeState(p, e.target.value))}
        >
          <option value="">Non postulé</option>
          {[TO_CHECK, ...APPLIED].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <button
          title="Masquer ou restaurer (M)"
          disabled={!ready}
          onClick={() => update({ hidden: !p.hidden })}
        >
          {p.hidden ? "Restaurer" : "Masquer"}
        </button>
        <a href={j.url} target="_blank" rel="noreferrer">
          Voir l’offre ↗
        </a>
      </section>
      {isApplied(p) && (
        <div className="dates">
          <label>
            Candidature envoyée le
            <input
              type="date"
              disabled={!ready}
              value={p.applied || ""}
              onChange={(e) => update({ applied: e.target.value })}
            />
          </label>
          <label>
            Relancer le
            <input
              type="date"
              disabled={!ready}
              value={p.followUp || ""}
              onChange={(e) => update({ followUp: e.target.value })}
            />
          </label>
        </div>
      )}
      <input
        aria-label="Notes"
        disabled={!ready}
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
function Company({ j, children }) {
  return (
    <span className="company">
      <Logo company={j.company} />
      <span className="name">
        {j.company}
        {children}
      </span>
      <span className="score">{score(j.rating)}</span>
    </span>
  );
}
function Card({ j, p, pressed, onClick }) {
  return (
    <button className="listing" aria-pressed={pressed} onClick={onClick}>
      <OfferSummary job={j} compact />
      <span className="badges">
        {j.archived ? (
          <em>Archivée</em>
        ) : (
          j.fresh && <em className="new">Nouvelle</em>
        )}
        {p.star && <em className="range" aria-label="Favori" title="Favori">★<span> Favori</span></em>}
        {p.state ? <em className="applied">{p.state}</em> : <span>Non postulé</span>}
        {isDue(p) && <em className="range">À relancer</em>}
      </span>
    </button>
  );
}
function Group({ rows, open, toggle, card }) {
  const { job, others } = rows[0];
  const box = React.useRef(null);
  if (!others) return card(job);
  function onToggle() {
    toggle();
    // Collapsing a long group would otherwise leave the list far below it.
    if (open)
      requestAnimationFrame(() =>
        box.current?.scrollIntoView({ block: "nearest" }),
      );
  }
  return (
    <div className="group" role="group" aria-label={job.company} ref={box}>
      <button className="group-head" aria-expanded={open} onClick={onToggle}>
        <Company j={job}>
          <small>{others + 1} offres</small>
        </Company>
        <span className="chevron" aria-hidden="true">
          {open ? "▴" : "▾"}
        </span>
      </button>
      {rows.map((row) => card(row.job))}
      {!open && (
        <button className="more" onClick={onToggle}>
          Afficher {others > 1 ? `les ${others} autres offres` : "l’autre offre"}
        </button>
      )}
    </div>
  );
}
const isTyping = (target) =>
  target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName);

export default function Results({ jobs, prefs, save, ready, grouped }) {
  const [chosen, select] = useState("");
  const [next, setNext] = useState("");
  const [expanded, setExpanded] = useState(new Set());
  const find = (url) => jobs.find((j) => j.url === url);
  const current = find(chosen) || find(next) || jobs[0];
  const rows = groupRows(jobs, expanded, grouped);
  const sections = [];
  for (const row of rows)
    if (row.nested) sections.at(-1).push(row);
    else sections.push([row]);
  const card = (job) => (
    <Card
      key={job.url}
      j={job}
      p={prefs[job.url] || {}}
      pressed={job.url === current.url}
      onClick={() => choose(job.url)}
    />
  );
  const list = React.useRef(null);
  useEffect(() => {
    list.current.scrollTop = 0;
  }, [jobs[0].url]);

  function update(patch) {
    // Hiding or unstarring can remove the offer from this list: keep the reader's place.
    setNext(neighbour(jobs, current, expanded, grouped));
    select(current.url);
    const tags = current.tags ?? extractTags(current);
    save(current.url, {
      ...prefs[current.url],
      ...patch,
      snapshot: { ...current, tags, body: "" },
    });
  }
  function choose(url) {
    select(url);
    if (window.matchMedia("(max-width: 800px)").matches)
      requestAnimationFrame(() => {
        const panel = document.getElementById("reader");
        panel?.focus({ preventScroll: true });
        panel?.scrollIntoView({ block: "start" });
      });
  }
  function toggle(key) {
    const open = new Set(expanded);
    if (!open.delete(key)) open.add(key);
    setExpanded(open);
  }
  function move(step) {
    let at = rows.findIndex((r) => r.job.url === current.url);
    // The current offer may sit inside a collapsed group.
    if (at < 0) at = rows.findIndex((r) => r.key === companyKey(current));
    const row = rows[Math.min(Math.max(at + step, 0), rows.length - 1)];
    select(row.job.url);
    requestAnimationFrame(() => {
      const card = list.current?.querySelector(".listing[aria-pressed=true]");
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ block: "nearest" });
    });
  }
  useEffect(() => {
    function onKey(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const p = prefs[current.url] || {};
      const key = e.key.toLowerCase();
      if (key === "j") move(1);
      else if (key === "k") move(-1);
      else if (!ready || e.repeat) return;
      else if (key === "f") update({ star: !p.star });
      else if (key === "m") update({ hidden: !p.hidden });
      // Never replace the status of an application already sent.
      else if (key === "v" && !isApplied(p))
        update({ state: p.state ? "" : TO_CHECK });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <>
      <div className="split">
        <div className="listings" ref={list} aria-label="Résultats">
          {sections.map((section) => (
            <Group
              key={section[0].key || section[0].job.url}
              rows={section}
              open={expanded.has(section[0].key)}
              toggle={() => toggle(section[0].key)}
              card={card}
            />
          ))}
        </div>
        <Reader j={current} prefs={prefs} update={update} ready={ready} />
      </div>
      <p className="hint shortcuts">
        <kbd>J</kbd> suivante · <kbd>K</kbd> précédente · <kbd>F</kbd> favori ·{" "}
        <kbd>M</kbd> masquer · <kbd>V</kbd> à vérifier
      </p>
    </>
  );
}
