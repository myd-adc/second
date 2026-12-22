import type { StoreWithDetails } from "../db/types";
import { addDays } from "./dates";
import { predictIrregular } from "./irregular";
import { nextOccurrences } from "./occurrences";
import type { DeliveryEvent, ISODate, Rule } from "./types";

export type Upcoming = { date: ISODate; rule: Rule; source: "rule" | "estimate" };

type Source = Pick<StoreWithDetails, "rules" | "events">;

const eventOn = (events: DeliveryEvent[], date: ISODate) => events.find((e) => e.date === date);

export function activeRules(store: Pick<StoreWithDetails, "rules">): Rule[] {
  return store.rules.filter((r) => r.isActive).map((r) => r.rule);
}

/** The next `count` deliveries from today on, with today's and yesterday's marks taken into account. */
export function upcomingDates(store: Source, today: ISODate, count: number): Upcoming[] {
  const { events } = store;
  const rules = activeRules(store);
  const isScheduled = (date: ISODate) => rules.some((r) => nextOccurrences(r, date, 1)[0] === date);

  const skipped = new Set<ISODate>();
  if (eventOn(events, today)?.happened === false) skipped.add(today);
  // A delivery that came a day early closes the scheduled one, unless its own day was scheduled as well.
  for (const came of [addDays(today, -1), today]) {
    if (eventOn(events, came)?.happened && !isScheduled(came)) skipped.add(addDays(came, 1));
  }

  const found = new Map<ISODate, Upcoming>();
  for (const rule of rules) {
    for (const date of nextOccurrences(rule, today, count + skipped.size)) {
      if (!skipped.has(date) && !found.has(date)) found.set(date, { date, rule, source: "rule" });
    }
  }
  if (rules.length === 0 || rules.some((r) => r.kind === "irregular")) {
    const date = predictIrregular(events, eventOn(events, today) ? addDays(today, 1) : today);
    if (date && !found.has(date)) found.set(date, { date, rule: { kind: "irregular" }, source: "estimate" });
  }
  return [...found.values()].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, count);
}
