import React from "react";

export function extractTags(job) {
  const skills =
    (job.title + " " + job.body).match(
      /\b(?:Python|JavaScript|TypeScript|Java|SQL|Docker|Linux|AWS|Azure|React|Kubernetes|SIEM|PyTorch|TensorFlow|Git|Master|anglais|hybride|télétravail)\b/gi,
    ) || [];
  const topics = Object.values(job.labels || {}).flat();
  return [...new Set([...topics, ...skills])].slice(0, 12);
}

export default function OfferSummary({ job, tags }) {
  const {
    rating,
    title,
    city,
    source,
    date,
    months = [],
    start,
    levels = [],
  } = job;
  const duration =
    months.length > 1
      ? months[0] + " à " + months.at(-1) + " mois"
      : months.length
        ? months[0] + " mois"
        : null;
  return (
    <>
      <h2>
        {job.fresh && !job.archived && <em className="new">Nouvelle</em>}
        {title?.trim() || "Intitulé non précisé"}
      </h2>
      <span>
        {city || "Lieu non précisé"} · {source || "Source non précisée"} ·{" "}
        {date ? "Publication du " + date : "Publication non datée"}
      </span>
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
        ) : (
          <span>Note employeur non disponible</span>
        )}
      </div>
      <dl className="facts">
        <div>
          <dt>Durée</dt>
          <dd>{duration || "Non précisée"}</dd>
        </div>
        <div>
          <dt>Début prévu</dt>
          <dd>{start || "Non précisé"}</dd>
        </div>
        <div>
          <dt>Rémunération</dt>
          <dd>{job.pay || "Non précisée"}</dd>
        </div>
        <div>
          <dt>Niveau</dt>
          <dd>
            {levels.length ? "Bac +" + levels.join(" / +") : "Non précisé"}
          </dd>
        </div>
      </dl>
      <div className="tags">
        <span>Tags</span>
        {tags.length ? (
          tags.map((t) => (
            <em className="topic" key={t}>
              {t}
            </em>
          ))
        ) : (
          <span>Aucun tag détecté</span>
        )}
      </div>
    </>
  );
}
