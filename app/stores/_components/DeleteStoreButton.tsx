"use client";

import { useState, useTransition } from "react";
import { deleteStoreAction } from "../actions";

export default function DeleteStoreButton({ id, name }: { id: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function remove() {
    setError(null);
    startTransition(async () => {
      try {
        const res = await deleteStoreAction(id); // redirects on success
        if (res && !res.ok) setError(res.error);
      } catch (err) {
        // redirect() surfaces as a framework-handled throw; rethrow anything else visibly
        if (err && typeof err === "object" && "digest" in err) throw err;
        setError("Не вдалося видалити магазин");
      }
    });
  }

  return (
    <div className="delete">
      {confirming ? (
        <>
          <h2>Видалити «{name}»?</h2>
          <p className="hint">Разом із ним зникнуть графік, години й журнал. Повернути не вийде.</p>
          <div className="btn-row">
          <button type="button" className="btn btn-danger" disabled={pending} aria-busy={pending} onClick={remove}>
            {pending ? "Видаляємо…" : "Точно видалити?"}
          </button>
          <button type="button" className="btn" disabled={pending} onClick={() => setConfirming(false)}>
            Лишити
          </button>
          </div>
        </>
      ) : (
        <button type="button" className="btn danger-text" onClick={() => setConfirming(true)}>
          Видалити магазин
        </button>
      )}
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
    </div>
  );
}
