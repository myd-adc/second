"use client";

import { useId } from "react";
import Icon from "@/app/_components/Icon";
import { DAYS_LONG, DAYS_SHORT, ddmm } from "@/lib/labels";
import { weekdayOf } from "@/lib/schedule/dates";
import type { ISODate } from "@/lib/schedule/types";
import { previewDates, type RuleKind, type RuleState } from "./form-state";

const KINDS: Array<{ value: RuleKind; label: string }> = [
  { value: "weekly", label: "щотижня" },
  { value: "every_n_weeks", label: "раз на кілька тижнів" },
  { value: "monthly_nth", label: "раз на місяць" },
  { value: "irregular", label: "без графіка" },
];
const NTHS = [
  { value: "1", label: "перший" },
  { value: "2", label: "другий" },
  { value: "3", label: "третій" },
  { value: "4", label: "четвертий" },
  { value: "-1", label: "останній" },
];

type Props = {
  rule: RuleState;
  number: number | null; // shown only when there are several
  today: ISODate;
  onChange: (patch: Partial<RuleState>) => void;
  onRemove: () => void;
};

export default function RuleEditor({ rule, number, today, onChange, onRemove }: Props) {
  const uid = useId();
  const f = (name: string) => `${uid}-${name}`;
  const dates = previewDates([rule], today);
  const multi = rule.kind === "weekly";

  function toggleDay(day: number) {
    if (!multi) return onChange({ weekday: day });
    const on = rule.weekdays.includes(day);
    onChange({ weekdays: on ? rule.weekdays.filter((d) => d !== day) : [...rule.weekdays, day] });
  }

  return (
    <fieldset className="rule">
      <legend className={number === null ? "visually-hidden" : undefined}>Графік {number ?? ""}</legend>
      <div className="field">
        <label htmlFor={f("kind")}>Як часто</label>
        <select id={f("kind")} value={rule.kind} onChange={(e) => onChange({ kind: e.target.value as RuleKind })}>
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </div>

      {rule.kind === "monthly_nth" && (
        <div className="field">
          <label htmlFor={f("nth")}>Який за рахунком у місяці</label>
          <select id={f("nth")} value={rule.nth} onChange={(e) => onChange({ nth: e.target.value })}>
            {NTHS.map((n) => (
              <option key={n.value} value={n.value}>
                {n.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {(multi || rule.kind === "monthly_nth") && (
        <div className="field" role="group" aria-labelledby={f("days")}>
          <span id={f("days")} className="label">
            {multi ? "Дні" : "День"}
          </span>
          <div className="day-toggles">
            {DAYS_SHORT.map((d, i) => (
              <button
                key={d}
                type="button"
                aria-label={DAYS_LONG[i]}
                aria-pressed={multi ? rule.weekdays.includes(i) : rule.weekday === i}
                onClick={() => toggleDay(i)}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      )}

      {rule.kind === "every_n_weeks" && (
        <>
          <div className="field">
            <label htmlFor={f("interval")}>Раз на скільки тижнів, від 2 до 8</label>
            <input
              id={f("interval")}
              type="number"
              inputMode="numeric"
              min={2}
              max={8}
              value={rule.intervalWeeks}
              onChange={(e) => onChange({ intervalWeeks: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor={f("anchor")}>Дата будь-якого завозу</label>
            <input id={f("anchor")} type="date" value={rule.anchorDate} onChange={(e) => onChange({ anchorDate: e.target.value })} />
          </div>
        </>
      )}

      <div className="preview" role="status">
        {rule.kind === "irregular" ? (
          "Після трьох відміток «Завіз був» з’явиться приблизна дата"
        ) : dates.length > 0 ? (
          <>
            <span className="label">Наступні завози</span>
            {dates.map((d) => `${DAYS_SHORT[weekdayOf(d)]} ${ddmm(d)}`).join(", ")}
          </>
        ) : !rule.isActive ? (
          "Графік вимкнено, завозів за ним не чекаємо"
        ) : multi ? (
          "Вибери один або кілька днів"
        ) : (
          "Заповни графік, і тут з’являться дати"
        )}
      </div>

      {rule.kind !== "irregular" && (
        <div className="field">
          <label htmlFor={f("time")}>Зазвичай о, необов’язково</label>
          <input id={f("time")} type="time" value={rule.timeOfDay} onChange={(e) => onChange({ timeOfDay: e.target.value })} />
        </div>
      )}

      <details className="more">
        <summary>
          Додатково <Icon name="chevron" size={18} />
        </summary>
        <label htmlFor={f("note")}>Нотатка до графіка</label>
        <input id={f("note")} type="text" maxLength={200} value={rule.note} onChange={(e) => onChange({ note: e.target.value })} />
        <label className="check">
          <input type="checkbox" checked={rule.isActive} onChange={(e) => onChange({ isActive: e.target.checked })} />
          Графік діє
        </label>
      </details>
      <button type="button" className="text-btn danger-text" onClick={onRemove}>
        Прибрати графік
      </button>
    </fieldset>
  );
}
