"use client";

import { useState, useTransition } from "react";
import { deleteDeliveryAction } from "../actions";

/** Two-step «Скасувати» for an older journal entry: it cannot be brought back with one tap. */
export default function CancelMarkButton({ storeId, entryId, label }: { storeId: string; entryId: string; label: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function cancel() {
    setError(null);
    startTransition(async () => {
      try {
        const res = await deleteDeliveryAction(storeId, entryId);
        if (!res.ok) setError(res.error);
      } catch {
        setError("Не вдалося скасувати відмітку. Спробуй ще раз.");
      }
    });
  }

  if (!confirming) {
    return (
      <button type="button" className="text-btn" aria-label={`Скасувати відмітку за ${label}`} onClick={() => setConfirming(true)}>
        Скасувати
      </button>
    );
  }
  return (
    <span className="confirm-line">
      <button type="button" className="btn btn-danger" disabled={pending} aria-busy={pending} onClick={cancel}>
        Точно скасувати?
      </button>
      <button type="button" className="btn" disabled={pending} onClick={() => setConfirming(false)}>
        Ні
      </button>
      {error && (
        <span role="alert" className="error-text">
          {error}
        </span>
      )}
    </span>
  );
}
