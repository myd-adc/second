import { addDays, daysBetween } from "./dates";
import { nextOccurrences, nthWeekdayOfMonth } from "./occurrences";
import type { DeliveryEvent, ISODate, Rule } from "./types";

export type Trust =
  | { kind: "score"; matched: number; checked: number }
  | { kind: "unchecked" } // marks exist, but none near a scheduled date
  | { kind: "never" }
  | { kind: "stale" }
  | { kind: "estimate" }; // no schedule: the date itself comes from the journal

type Scheduled = Exclude<Rule, { kind: "irregular" }>;

const WINDOW = 5;

/** Up to `count` scheduled dates strictly before `today`, latest first. */
function previousOccurrences(rule: Scheduled, today: ISODate, count: number): ISODate[] {
  const out: ISODate[] = [];
  if (rule.kind !== "monthly_nth") {
    const step = rule.kind === "weekly" ? 7 : 7 * rule.intervalWeeks;
    let d = addDays(nextOccurrences(rule, today, 1)[0], -step);
    while (out.length < count) {
      out.push(d);
      d = addDays(d, -step);
    }
    return out;
  }

  let year = Number(today.slice(0, 4));
  let month = Number(today.slice(5, 7));
  while (out.length < count) {
    const d = nthWeekdayOfMonth(year, month, rule.weekday, rule.nth);
    if (d < today) out.push(d);
    month -= 1;
    if (month < 1) {
      month = 12;
      year -= 1;
    }
  }
  return out;
}

function staleAfterDays(rule: Scheduled): number {
  switch (rule.kind) {
    case "weekly":
      return 14;
    case "every_n_weeks":
      return 7 * rule.intervalWeeks * 2;
    case "monthly_nth":
      return 62;
  }
}

/** How far the journal backs the schedule. Dates nobody checked say nothing, so they are left out. */
export function trustOf(rule: Rule, events: DeliveryEvent[], today: ISODate): Trust {
  if (rule.kind === "irregular") return { kind: "estimate" };
  if (events.length === 0) return { kind: "never" };

  const last = events.reduce((acc, e) => (e.date > acc ? e.date : acc), events[0].date);
  if (daysBetween(last, today) > staleAfterDays(rule)) return { kind: "stale" };

  const near = (date: ISODate) => events.filter((e) => Math.abs(daysBetween(date, e.date)) <= 1);
  const checked = previousOccurrences(rule, today, WINDOW).map(near).filter((found) => found.length > 0);
  if (checked.length === 0) return { kind: "unchecked" };
  const matched = checked.filter((found) => found.some((e) => e.happened)).length;
  return { kind: "score", matched, checked: checked.length };
}

export function trustText(t: Trust): string {
  switch (t.kind) {
    case "score":
      return `графік справдився ${t.matched} з ${t.checked}`;
    case "unchecked":
      return "графік ще не перевіряли";
    case "never":
      return "ще не підтверджували";
    case "stale":
      return "давно не підтверджували";
    case "estimate":
      return "дата приблизна, за журналом";
  }
}
