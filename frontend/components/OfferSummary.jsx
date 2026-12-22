import React from "react";

export function extractTags(job) {
  const skills =
    (job.title + " " + job.body).match(
      /\b(?:Python|JavaScript|TypeScript|Java|SQL|Docker|Linux|AWS|Azure|React|Kubernetes|SIEM|PyTorch|TensorFlow|Git|Master|anglais|hybride|télétravail)\b/gi,
    ) || [];
  const topics = Object.values(job.labels || {}).flat();
  return [...new Set([...topics, ...skills])].slice(0, 12);
}

export function score(rating) {
  return rating ? "★ " + rating.stars.toFixed(1).replace(".", ",") + "/5" : "★ —";
}

export default function OfferSummary({ job, compact, children }) {
  const { rating, months = [], levels = [] } = job;
  const duration = months.length
    ? months[0] + (months.length > 1 ? "–" + months.at(-1) : "") + " mois"
    : "—";
  const note = job.uncertain ? " · À vérifier" : job.negotiation ? " · À négocier" : "";
  const facts = [
    ["Durée", duration + note],
    ["Début", job.start],
    ["Rémunération", job.pay],
    ["Niveau", levels.length ? "Bac +" + levels.join(" / +") : null],
  ];
  const title = job.title?.trim() || "—";
  const grid = (
    <span className="facts">
      {facts.map(([label, value]) => (
        <span key={label}>
          <span className="fact-label">{label}</span>
          <strong title={value || undefined}>{value || "—"}</strong>
        </span>
      ))}
    </span>
  );
  if (compact) {
    return (
      <>
        <b title={title}>{title}</b>
        <span className="listing-meta">
          <span>Entreprise</span>
          <strong title={job.company}>{job.company || "—"}</strong>
          <span title="Note employeur">{score(rating)}</span>
          <span>Lieu</span>
          <strong title={job.city}>{job.city || "—"}</strong>
        </span>
        {grid}
      </>
    );
  }
  const tags = [];
  for (const raw of job.tags ?? extractTags(job)) {
    const tag = raw.trim();
    if (tag && !tags.some((t) => t.toLowerCase() === tag.toLowerCase()))
      tags.push(tag);
    if (tags.length === 3) break;
  }
  return (
    <>
      <section>
        <h2>
          {job.archived ? <em>Archivée</em> : job.fresh && <em className="new">Nouvelle</em>}
          {title}
        </h2>
        {children}
      </section>
      <span className="offer-meta">
        <strong>{job.company || "—"}</strong>
        {job.city && ` · ${job.city}`}
        {rating && <span aria-label="Note employeur"> · {score(rating)}</span>}
      </span>
      {grid}
      <span className="tags">
        {tags.length ? tags.map((tag) => (
          <em className="topic" key={tag}>{tag}</em>
        )) : "—"}
      </span>
      <span className="publication">
        {job.source || "—"} · Publié le {job.date || "—"}
      </span>
      <OfferDetails job={job} />
    </>
  );
}

function OfferDetails({ job }) {
  const categories = Object.keys(job.labels || {}).join(" / ") || job.cat;
  const { rating } = job;
  if (!categories && !job.cyberEmployer && !job.checked && !job.manual && !rating)
    return null;
  return (
    <details className="offer-details">
      <summary>Détails et sources</summary>
      {categories && <p>{categories}</p>}
      {job.cyberEmployer && <p>Employeur cyber</p>}
      {job.checked && (
        <p>
          {job.checkFailed
            ? "Vérification impossible. Dernière lecture"
            : "Durée retrouvée sur la page source"}{" "}
          · {job.checked}. Candidatures à confirmer auprès de l’employeur.{" "}
          <a href={job.evidence || job.url} target="_blank" rel="noreferrer">
            Voir la source ↗
          </a>
        </p>
      )}
      {job.manual && (
        <p>
          Annonce consultée le {job.manual}. Disponibilité à vérifier sur le
          site.{" "}
          <a href={job.evidence || job.url} target="_blank" rel="noreferrer">
            Source de la durée ↗
          </a>
        </p>
      )}
      <div className="rating">
        {rating ? (
          <>
            <a href={rating.url} target="_blank" rel="noreferrer">
              ★ {rating.stars.toFixed(1).replace(".", ",")}/5 · {rating.count}{" "}
              avis · {rating.source} ↗
            </a>
            <span>Avis salariés · consulté le {rating.checked}</span>
          </>
        ) : null}
      </div>
    </details>
  );
}
