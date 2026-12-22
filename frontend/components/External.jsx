import React from "react";

const portals = {
  "Welcome to the Jungle": "welcometothejungle.com/fr",
  JobTeaser: "jobteaser.com/fr",
  HelloWork: "hellowork.com",
  "France Travail": "candidat.francetravail.fr",
  APEC: "apec.fr",
  "Stage.fr": "stage.fr",
  Cyberjobs: "cyberjobs.fr",
};
const employers = {
  Thales: "careers.thalesgroup.com",
  Airbus: "airbus.wd3.myworkdayjobs.com",
  "Orange Cyberdefense": "orange.jobs",
  ANSSI: "cyber.gouv.fr",
  "Sekoia.io": "sekoia.io",
  Stormshield: "stormshield.com",
  "Hugging Face": "apply.workable.com/huggingface",
  Criteo: "careers.criteo.com",
  Owkin: "owkin.com",
  Capgemini: "careers.capgemini.com",
  "Dassault Systèmes": "3ds.com",
  Atos: "jobs.atos.net",
  CGI: "cgi.com",
  Accenture: "accenture.com",
  "BNP Paribas": "group.bnpparibas",
  "Société Générale": "careers.societegenerale.com",
  "Crédit Agricole": "groupecreditagricole.jobs",
  AXA: "recrutement.axa.fr",
};
export default function External({ city, cat, q, duration }) {
  const area = city === "France entière" ? "France" : city;
  const domain =
    {
      Tous: "informatique OR cybersécurité OR IA",
      "IA & Data": "IA OR data OR machine learning",
    }[cat] || cat;
  const keywords =
    "(" +
    (q.trim() || domain) +
    ")" +
    (duration === "confirmed" ? ' "4 mois"' : "");
  const link = (name, url) => (
    <a key={name} href={url} target="_blank" rel="noreferrer">
      {name} ↗
    </a>
  );
  const search = (sites) =>
    Object.entries(sites).map(([name, site]) =>
      link(
        name,
        "https://www.google.com/search?q=" +
          encodeURIComponent(
            "site:" +
              site +
              " (stage OR internship) (" +
              keywords +
              ") " +
              area,
          ),
      ),
    );
  return (
    <details className="external">
      <summary>Élargir la recherche sur d’autres sites ↗</summary>
      <p>
        Recherche externe · {keywords} · {area}. Durée à vérifier sur le site
        externe.
      </p>
      <div>
        {link(
          "LinkedIn",
          "https://www.linkedin.com/jobs/search/?" +
            new URLSearchParams({ keywords, location: area, f_JT: "I" }),
        )}
        {link(
          "Indeed",
          "https://fr.indeed.com/jobs?" +
            new URLSearchParams({ q: "stage " + keywords, l: area }),
        )}
      </div>
      <h4>Recherche Google par site</h4>
      <div>{search(portals)}</div>
      <h4>Recherche Google par employeur</h4>
      <div>{search(employers)}</div>
    </details>
  );
}
