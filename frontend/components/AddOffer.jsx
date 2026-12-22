import React, { useRef, useState } from "react";

export default function AddOffer({ disabled, add }) {
  const dialog = useRef(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/offer", {
        method: "POST",
        headers: { "X-Radar": "1", "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (response.status === 400) {
        setMessage("Vérifiez le lien HTTPS et les informations saisies.");
        return;
      }
      if (!response.ok) throw Error();
      const job = await response.json();
      if (!add(job)) {
        setMessage("Ce lien est déjà dans le radar.");
        return;
      }
      form.reset();
      dialog.current.close();
    } catch {
      setMessage("Serveur inaccessible. Réessayez dans un instant.");
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <button
        className="add-offer"
        aria-haspopup="dialog"
        onClick={() => {
          setMessage("");
          dialog.current.showModal();
          dialog.current.querySelector("input").focus();
        }}
      >
        ＋ Ajouter une offre
      </button>
      <dialog
        ref={dialog}
        className="personal"
        aria-labelledby="add-title"
        aria-describedby="add-help"
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
        onKeyDown={(event) => event.stopPropagation()}
      >
        <div className="dialog-heading">
          <h2 id="add-title">Ajouter une offre</h2>
          <button aria-label="Fermer" disabled={pending} onClick={() => dialog.current.close()}>
            ×
          </button>
        </div>
        <p id="add-help">
          Seul le lien est obligatoire. Le radar ne consulte pas la page.
          Collez les missions et la durée pour classer l’offre.
        </p>
        <form onSubmit={submit}>
          <fieldset disabled={pending}>
            <label>Lien HTTPS<input name="url" type="url" placeholder="https://…" required /></label>
            <label>Intitulé<input name="title" /></label>
            <label>Entreprise<input name="company" /></label>
            <label>Ville<input name="city" /></label>
            <label>Description<textarea name="body" rows={4} maxLength={50000} /></label>
          </fieldset>
          {message && <p role="alert">{message}</p>}
          <div className="dialog-actions">
            <button type="button" disabled={pending} onClick={() => dialog.current.close()}>
              Annuler
            </button>
            <button className="primary" disabled={disabled || pending}>
              {pending ? "Ajout en cours…" : "Ajouter aux favoris"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
