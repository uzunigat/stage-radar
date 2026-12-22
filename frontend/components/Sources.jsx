import React from "react";
export default function Sources({ data }) {
  const { sources, status } = data;
  return (
    <details>
      <summary>Sources de recrutement ({Object.keys(sources).length})</summary>
      <p>
        Recherche multi-employeurs ·{" "}
        {Object.keys(sources)
          .filter((n) => sources[n] === "Multi-employeurs")
          .join(", ")}
      </p>
      {data.disabled?.length > 0 && (
        <p>
          Non configuré · {data.disabled.join(", ")} (identifiants requis, voir
          README.md)
        </p>
      )}
      {Object.entries(sources).map(([name, type]) => {
        const [date, err, n] = status[name] || [];
        return (
          <p key={name}>
            {name} · {type} —{" "}
            {date ? n + " offre(s) · " + date + " UTC" : "Jamais synchronisé"}{" "}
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
  );
}
