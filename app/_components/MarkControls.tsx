"use client";

import { useState, useTransition } from "react";
import { deleteDeliveryAction, markDeliveryAction } from "@/app/(map)/stores/[id]/actions";
import { todayInKyiv } from "@/lib/schedule/today";
import type { ISODate } from "@/lib/schedule/types";
import Icon from "./Icon";
import { useWeek } from "./WeekContext";

type Props = {
  storeId: string;
  /** The user's own mark for the date being marked: shown instead of the buttons. */
  mine: { id: string; happened: boolean } | null;
  /** Empty means «today», resolved at tap time: the tab may have been open since yesterday. */
  date?: ISODate | "";
  note?: string;
  onStart?: () => void;
  onSaved?: (date: ISODate) => void;
};

const FAILED = "Не збереглося. Перевір мережу й натисни ще раз.";

export default function MarkControls({ storeId, mine, date = "", note = "", onStart, onSaved }: Props) {
  const [pending, startTransition] = useTransition();
  const [saving, setSaving] = useState<boolean | null>(null);
  const { failures, setFailure } = useWeek();
  const error = failures[storeId];

  function run(work: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: () => void) {
    if (pending) return;
    setFailure(storeId, null);
    onStart?.();
    startTransition(async () => {
      try {
        const res = await work();
        if (res.ok) done?.();
        else setFailure(storeId, res.error);
      } catch {
        setFailure(storeId, FAILED);
      }
    });
  }

  function mark(happened: boolean) {
    const day = date || todayInKyiv(new Date());
    setSaving(happened);
    run(
      () => markDeliveryAction(storeId, happened, day, note),
      () => onSaved?.(day),
    );
  }

  return (
    <div className="mark">
      {mine ? (
        // «fresh» only until the tick is drawn: an old mark must not replay it every time it is shown again
        <div
          className={saving === null ? "mark-mine" : "mark-mine mark-fresh"}
          onAnimationEnd={(e) => e.animationName === "draw" && setSaving(null)}
        >
          <span className="with-icon">
            <Icon name="check" size={18} />
            <span role="status">Твоя відмітка: {mine.happened ? "завіз був" : "завозу не було"}</span>
          </span>
          <button type="button" className="btn" disabled={pending} aria-busy={pending} onClick={() => run(() => deleteDeliveryAction(storeId, mine.id))}>
            {pending ? "Скасовуємо…" : "Скасувати"}
          </button>
        </div>
      ) : (
        <div className="mark-buttons">
          <button type="button" className="btn btn-solid" disabled={pending} aria-busy={pending && saving === true} onClick={() => mark(true)}>
            {pending && saving ? "Зберігаємо…" : "Завіз був"}
          </button>
          <button type="button" className="btn" disabled={pending} aria-busy={pending && saving === false} onClick={() => mark(false)}>
            {pending && saving === false ? "Зберігаємо…" : "Завозу не було"}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
    </div>
  );
}
