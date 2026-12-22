import { formatCoordinates, parseCoordinates } from "@/lib/coordinates";
import type { StoreWithDetails } from "@/lib/db/types";
import { weekdayOf } from "@/lib/schedule/dates";
import type { ISODate } from "@/lib/schedule/types";
import { upcomingDates } from "@/lib/schedule/upcoming";
import { validateRule } from "@/lib/schedule/validate";

export type RuleKind = "weekly" | "every_n_weeks" | "monthly_nth" | "irregular";

export type HoursMode = "open" | "closed" | "unknown";
export type HoursState = { mode: HoursMode; opens: string; closes: string };

export type RuleState = {
  key: string; // client-only React key
  kind: RuleKind;
  weekdays: number[]; // weekly: saved as one rule per day
  weekday: number; // monthly_nth
  intervalWeeks: string;
  anchorDate: string;
  nth: string; // "1" | "2" | "3" | "4" | "-1"
  timeOfDay: string;
  note: string;
  isActive: boolean;
};

export type FormState = {
  id?: string;
  name: string;
  address: string;
  notes: string;
  coordinates: string; // raw "lat, lng" text; parsed in toPayload
  hours: HoursState[]; // index = weekday (0 = Monday)
  rules: RuleState[];
};

const UNKNOWN: HoursState = { mode: "unknown", opens: "", closes: "" };
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function emptyFormState(): FormState {
  return {
    name: "",
    address: "",
    notes: "",
    coordinates: "",
    hours: Array.from({ length: 7 }, () => ({ ...UNKNOWN })),
    rules: [],
  };
}

export function newRuleState(today: ISODate, key: string): RuleState {
  return {
    key,
    kind: "weekly",
    weekdays: [],
    weekday: 0,
    intervalWeeks: "2",
    anchorDate: today,
    nth: "1",
    timeOfDay: "",
    note: "",
    isActive: true,
  };
}

/** Weekly rules that differ only by the day share one editor; toPayload splits them again. */
function mergeWeekly(rules: RuleState[]): RuleState[] {
  const out: RuleState[] = [];
  for (const r of rules) {
    const same = r.kind === "weekly"
      ? out.find((o) => o.kind === "weekly" && o.timeOfDay === r.timeOfDay && o.note === r.note && o.isActive === r.isActive)
      : undefined;
    if (same) same.weekdays = [...new Set([...same.weekdays, ...r.weekdays])];
    else out.push(r);
  }
  return out;
}

/** Edit page: a weekday without a stored row has unknown hours. */
export function formStateFromStore(store: StoreWithDetails): FormState {
  const hours = Array.from({ length: 7 }, (_, weekday): HoursState => {
    const h = store.hours.find((x) => x.weekday === weekday);
    if (h?.isClosed) return { ...UNKNOWN, mode: "closed" };
    if (!h || h.opens === null || h.closes === null) return { ...UNKNOWN };
    return { mode: "open", opens: h.opens, closes: h.closes };
  });
  const rules = store.rules.map((r, i): RuleState => {
    const base = { ...newRuleState("", `r${i}`), kind: r.rule.kind, isActive: r.isActive, timeOfDay: r.timeOfDay ?? "", note: r.note };
    switch (r.rule.kind) {
      case "weekly":
        return { ...base, weekdays: [r.rule.weekday] };
      case "every_n_weeks":
        return { ...base, weekday: r.rule.weekday, intervalWeeks: String(r.rule.intervalWeeks), anchorDate: r.rule.anchorDate };
      case "monthly_nth":
        return { ...base, weekday: r.rule.weekday, nth: String(r.rule.nth) };
      case "irregular":
        return base;
    }
  });
  return {
    id: store.id,
    name: store.name,
    address: store.address ?? "",
    notes: store.notes ?? "",
    coordinates: formatCoordinates(store.lat, store.lng),
    hours,
    rules: mergeWeekly(rules),
  };
}

function rulesToPayload(r: RuleState): unknown[] {
  switch (r.kind) {
    case "weekly":
      // no days: one rule without a weekday, which the server turns into a visible error
      return r.weekdays.length === 0
        ? [{ kind: "weekly" }]
        : [...r.weekdays].sort((a, b) => a - b).map((weekday) => ({ kind: "weekly", weekday }));
    case "every_n_weeks":
      return [{
        kind: "every_n_weeks",
        // derived from the anchor; 0 as a harmless fallback so the anchor error is what the user sees
        weekday: ISO.test(r.anchorDate) ? weekdayOf(r.anchorDate) : 0,
        intervalWeeks: r.intervalWeeks.trim() === "" ? null : Number(r.intervalWeeks),
        anchorDate: r.anchorDate,
      }];
    case "monthly_nth":
      return [{ kind: "monthly_nth", weekday: r.weekday, nth: Number(r.nth) }];
    case "irregular":
      return [{ kind: "irregular" }];
  }
}

const PREVIEW_COUNT = 4;

/** The next dates these rules would give; unfinished rules are skipped. */
export function previewDates(rules: RuleState[], today: ISODate): ISODate[] {
  const valid = rules.filter((r) => r.isActive).flatMap((r) =>
    rulesToPayload(r).flatMap((raw) => {
      const v = validateRule(raw);
      return v.ok ? [{ id: r.key, rule: v.rule, isActive: true, timeOfDay: null, note: "" }] : [];
    }),
  );
  return upcomingDates({ rules: valid, events: [] }, today, PREVIEW_COUNT).map((u) => u.date);
}

/** Serialisable object for the hidden `payload` field; the server re-validates everything. */
export function toPayload(s: FormState): Record<string, unknown> {
  const coords = parseCoordinates(s.coordinates);
  return {
    ...(s.id ? { id: s.id } : {}),
    name: s.name,
    address: s.address,
    notes: s.notes,
    lat: coords === null || coords === "invalid" ? null : coords.lat,
    lng: coords === null || coords === "invalid" ? null : coords.lng,
    // the server turns this into a visible validation error instead of silently dropping the text
    ...(coords === "invalid" ? { coordinatesInvalid: true } : {}),
    // «невідомо» = no row for that day
    hours: s.hours.flatMap((h, weekday) => {
      if (h.mode === "unknown") return [];
      const open = h.mode === "open";
      return [{ weekday, isClosed: !open, opens: open ? h.opens : null, closes: open ? h.closes : null }];
    }),
    rules: s.rules.flatMap((r) =>
      rulesToPayload(r).map((rule) => ({
        rule,
        isActive: r.isActive,
        timeOfDay: r.timeOfDay === "" ? null : r.timeOfDay,
        note: r.note,
      })),
    ),
  };
}
