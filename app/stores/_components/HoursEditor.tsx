"use client";

import { useState } from "react";
import { DAYS_LONG, DAYS_SHORT } from "@/lib/labels";
import type { HoursState } from "./form-state";

const UNKNOWN: HoursState = { mode: "unknown", opens: "", closes: "" };
const CLOSED: HoursState = { mode: "closed", opens: "", closes: "" };
/** What nearly all second-hand stores in Lviv have. */
const USUAL = [["10:00", "18:00"], ["10:00", "19:00"], ["10:00", "20:00"], ["09:00", "19:00"], ["09:00", "20:00"], ["11:00", "19:00"]] as const;
const GROUPS = [
  { label: "Усі дні", days: [0, 1, 2, 3, 4, 5, 6] },
  { label: "Пн–Пт", days: [0, 1, 2, 3, 4] },
  { label: "Сб–Нд", days: [5, 6] },
];

const short = (time: string) => time.replace(/^0/, "").replace(/:00$/, "");
const spoken = (h: HoursState) =>
  h.mode === "closed" ? "вихідний" : h.mode === "unknown" ? "невідомо" : `${h.opens || "?"}–${h.closes || "?"}`;

/** Choose days, then their hours: one tap fills the whole week. */
export default function HoursEditor({ hours, onChange }: { hours: HoursState[]; onChange: (hours: HoursState[]) => void }) {
  const [days, setDays] = useState<number[]>(() => (hours.every((h) => h.mode === "unknown") ? GROUPS[0].days : []));
  // these days have got their hours: the next day tapped starts a new choice
  const [done, setDone] = useState(false);

  function change(next: (h: HoursState) => HoursState) {
    onChange(hours.map((h, i) => (days.includes(i) ? next(h) : h)));
    setDone(true);
  }

  function toggle(day: number) {
    setDays(done ? [day] : days.includes(day) ? days.filter((d) => d !== day) : [...days, day]);
    setDone(false);
  }

  function choose(group: number[]) {
    setDays(group);
    setDone(false);
  }

  const setTime = (k: "opens" | "closes", value: string) =>
    change((h) => {
      const next: HoursState = { ...h, mode: "open", [k]: value };
      return next.opens === "" && next.closes === "" ? UNKNOWN : next;
    });

  const chosen = days.map((d) => hours[d]);
  const none = chosen.length === 0;
  const all = (test: (h: HoursState) => boolean) => !none && chosen.every(test);
  const common = (k: "opens" | "closes") => (all((h) => h[k] === chosen[0][k]) ? chosen[0][k] : "");
  const half = all((h) => h.mode === "open") && (common("opens") === "") !== (common("closes") === "");

  return (
    <div className="hours-edit">
      <p className="hint">{none ? "Обери дні, яким треба змінити години." : "Обери дні, потім натисни їхні години."}</p>
      <div className="link-row">
        {GROUPS.map((g) => (
          <button key={g.label} type="button" className="text-btn" onClick={() => choose(g.days)}>
            {g.label}
          </button>
        ))}
      </div>
      <div className="day-toggles hours-days" role="group" aria-label="Дні">
        {hours.map((h, i) => (
          <button key={i} type="button" aria-pressed={days.includes(i)} aria-label={`${DAYS_LONG[i]}, ${spoken(h)}`} onClick={() => toggle(i)}>
            {DAYS_SHORT[i]}
            <small>
              {h.mode === "open" ? (
                <>
                  <span>{short(h.opens) || "?"}</span>
                  <span>{short(h.closes) || "?"}</span>
                </>
              ) : (
                <span>{h.mode === "closed" ? "вих." : "?"}</span>
              )}
            </small>
          </button>
        ))}
      </div>
      <fieldset className="hours-pick" disabled={none}>
        <legend className="visually-hidden">Години обраних днів</legend>
        {USUAL.map(([opens, closes]) => (
          <button
            key={opens + closes}
            type="button"
            aria-pressed={all((h) => h.opens === opens && h.closes === closes)}
            onClick={() => change(() => ({ mode: "open", opens, closes }))}
          >
            {short(opens)}–{short(closes)}
          </button>
        ))}
        <button type="button" className="hours-wide" aria-pressed={all((h) => h.mode === "closed")} onClick={() => change(() => CLOSED)}>
          Вихідний
        </button>
        <button type="button" className="hours-wide" aria-pressed={all((h) => h.mode === "unknown")} onClick={() => change(() => UNKNOWN)}>
          Невідомо
        </button>
        <div className="hours-own">
          <span>Інші:</span>
          {(["opens", "closes"] as const).map((k) => (
            <input
              key={k}
              type="time"
              required={half}
              aria-label={k === "opens" ? "Відкриття" : "Закриття"}
              value={common(k)}
              onChange={(e) => setTime(k, e.target.value)}
            />
          ))}
        </div>
      </fieldset>
    </div>
  );
}
