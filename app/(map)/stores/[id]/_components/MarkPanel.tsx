"use client";

import { useState } from "react";
import Fold from "@/app/_components/Fold";
import Icon from "@/app/_components/Icon";
import MarkControls from "@/app/_components/MarkControls";
import { useWeek } from "@/app/_components/WeekContext";
import { ddmm } from "@/lib/labels";
import { MAX_NOTE } from "@/lib/mark-input";
import { todayInKyiv } from "@/lib/schedule/today";
import type { ISODate } from "@/lib/schedule/types";

export default function MarkPanel({ storeId, today }: { storeId: string; today: ISODate }) {
  const mine = useWeek().marks[storeId] ?? null;
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<ISODate | "">("");
  const [max, setMax] = useState(today);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState<ISODate | null>(null);

  function onSaved(day: ISODate) {
    setSaved(day === todayInKyiv(new Date()) ? null : day);
    setDate("");
    setNote("");
    setOpen(false);
  }

  return (
    <section className="mark-panel" aria-label="Відмітити завіз">
      <h2>{open ? "Чи був завіз?" : "Чи був сьогодні завіз?"}</h2>
      <Fold open={open}>
        <div className="mark-fields">
          <label className="field">
            <span>Дата</span>
            <input
              type="date"
              value={date || max}
              max={max}
              onFocus={() => setMax(todayInKyiv(new Date()))}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Нотатка, необов’язково</span>
            <input
              type="text"
              value={note}
              maxLength={MAX_NOTE}
              placeholder="Наприклад, багато взуття"
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>
      </Fold>
      <MarkControls storeId={storeId} mine={open ? null : mine} date={open ? date : ""} note={open ? note : ""} onSaved={onSaved} />
      {saved && (
        <p role="status" className="row-sub">
          Записано за {ddmm(saved)}
        </p>
      )}
      <button type="button" className="text-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Лише сьогодні, без нотатки" : "Інша дата або нотатка"} <Icon name="chevron" size={18} />
      </button>
    </section>
  );
}
