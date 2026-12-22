"use client";

import { useState } from "react";
import { DAYS_LONG, DAYS_SHORT } from "@/lib/labels";
import type { HoursMode, HoursState } from "./form-state";

const same = (a: HoursState, b: HoursState) => a.mode === b.mode && a.opens === b.opens && a.closes === b.closes;

export default function HoursEditor({ hours, onChange }: { hours: HoursState[]; onChange: (hours: HoursState[]) => void }) {
  // the day whose hours can be copied: the one edited last
  const [source, setSource] = useState<number | null>(null);
  const set = (day: number, next: HoursState) => onChange(hours.map((h, i) => (i === day ? next : h)));

  function setMode(day: number, mode: HoursMode) {
    setSource(day);
    set(day, mode === "open" ? { ...hours[day], mode } : { mode, opens: "", closes: "" });
  }

  return (
    <ul className="hours-edit">
      {hours.map((h, day) => (
        <li key={day}>
          <div className="hours-row" role="group" aria-label={DAYS_LONG[day]}>
            <span className="hours-day" aria-hidden="true">
              {DAYS_SHORT[day]}
            </span>
            <select aria-label="Стан" value={h.mode} onChange={(e) => setMode(day, e.target.value as HoursMode)}>
              <option value="open">відчинено</option>
              <option value="closed">вихідний</option>
              <option value="unknown">невідомо</option>
            </select>
            {h.mode === "open" && (
              <>
                {(["opens", "closes"] as const).map((k) => (
                  <input
                    key={k}
                    type="time"
                    required
                    aria-label={k === "opens" ? "Відкриття" : "Закриття"}
                    value={h[k]}
                    onFocus={() => setSource(day)}
                    onChange={(e) => set(day, { ...h, [k]: e.target.value })}
                  />
                ))}
              </>
            )}
          </div>
          {source === day && h.mode === "open" && h.opens !== "" && h.closes !== "" && (
            <fieldset className="copy-hours">
              <legend>Такі самі години ще в ці дні</legend>
              <div className="day-toggles">
                {hours.map((other, i) => {
                  if (i === day) return null;
                  const on = same(other, h);
                  return (
                    <button
                      key={i}
                      type="button"
                      aria-pressed={on}
                      aria-label={DAYS_LONG[i]}
                      onClick={() => set(i, on ? { mode: "unknown", opens: "", closes: "" } : { ...h })}
                    >
                      {DAYS_SHORT[i]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
        </li>
      ))}
    </ul>
  );
}
