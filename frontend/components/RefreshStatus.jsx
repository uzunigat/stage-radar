import React from "react";

export default function RefreshStatus({
  data,
  events,
  busy,
  error,
  failed,
  prefs,
  shown,
  showOffers,
}) {
  const { jobs, sources, status } = data;
  const waiting = Object.keys(sources).filter(
    (name) => !events.some((e) => e.name === name),
  );
  const newlyFound = jobs.filter((j) => j.fresh);
  const missingDescriptions = data.diagnostics?.JobShift?.missing || 0;
  const duplicates =
    Object.values(status).reduce((sum, row) => sum + row[2], 0) -
    jobs.filter((j) => !j.manual).length;
  return (
    <>
      {" "}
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
                {events.length} / {Object.keys(sources).length} sources traitées
                · {events.filter((e) => e.error).length} en échec ·{" "}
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
                    {jobs.filter((j) => j.fourMonths).length} compatibles avec 4
                    mois · {jobs.filter((j) => j.negotiation).length} à négocier
                    · {jobs.filter((j) => !j.fourMonths && !j.negotiation).length} sans durée
                    détectée · {duplicates} doublons écartés · {shown} affichées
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
                      description. Vérifiez la durée sur le site de l’employeur.
                    </p>
                  )}
                  {newlyFound.some((j) => !prefs[j.url]?.hidden) && (
                    <button
                      onClick={() => {
                        showOffers(true);
                      }}
                    >
                      Afficher les nouveautés
                    </button>
                  )}
                  <button
                    onClick={() => {
                      showOffers(false);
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
    </>
  );
}
