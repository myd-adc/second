import type { StoreWithDetails } from "../db/types";
import { dayStatus, type DayStatus } from "../opening-hours/day-status";
import { addDays } from "./dates";
import { NO_SCHEDULE, ruleLabel } from "./rule-label";
import { todayInKyiv } from "./today";
import { trustOf, type Trust } from "./trust";
import type { ISODate, Rule } from "./types";
import { activeRules, upcomingDates } from "./upcoming";

export type Verdict = "confirmed" | "denied" | null;

export type Delivery = {
  storeId: string;
  date: ISODate;
  trust: Trust;
  status: DayStatus;
  /** The delivery is due on a day the store does not work. */
  closedDay: boolean;
  /** What today's marks say; always null for other days. */
  verdict: Verdict;
};

export type WeekStore = {
  id: string;
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  ruleLabel: string;
  nextDate: ISODate | null;
  /** The next delivery falls on a day the store does not work. */
  nextDayOff: boolean;
  today: DayStatus;
};

export type WeekView = {
  today: ISODate;
  days: Array<{ date: ISODate; count: number; deliveries: Delivery[] }>;
  stores: Record<string, WeekStore>;
  /** Stores with nothing in these seven days, the nearest known date first. */
  offWeek: string[];
};

const WEEK = 7;

function deliveriesOf(store: StoreWithDetails, today: ISODate, now: Date): Delivery[] {
  const end = addDays(today, WEEK);
  const mark = store.events.find((e) => e.date === today);
  const due = new Map<ISODate, Rule>(
    upcomingDates(store, today, WEEK)
      .filter((u) => u.date < end)
      .map((u) => [u.date, u.rule]),
  );
  if (mark && !due.has(today)) {
    // «не було» removed today from the forecast: keep the row only if a delivery was due
    const others = store.events.filter((e) => e !== mark);
    const planned = upcomingDates({ rules: store.rules, events: others }, today, 1)[0];
    if (planned?.date === today) due.set(today, planned.rule);
    else if (mark.happened) due.set(today, activeRules(store)[0] ?? { kind: "irregular" });
  }

  return [...due].map(([date, rule]) => {
    const status = dayStatus(store.hours, date, now);
    return {
      storeId: store.id,
      date,
      trust: trustOf(rule, store.events, today),
      status,
      closedDay: status.kind === "dayoff",
      verdict: date === today && mark ? (mark.happened ? "confirmed" : "denied") : null,
    };
  });
}

function rank(d: Delivery): number {
  if (d.verdict === "denied") return 3;
  if (d.status.kind === "closed" || d.status.kind === "dayoff") return 2;
  return d.status.kind === "unknown" ? 1 : 0;
}

const byName = (a: WeekStore, b: WeekStore) => a.name.localeCompare(b.name, "uk");

/** Where one can go first; then the nearest; then by name. */
export function sortDeliveries(
  list: Delivery[],
  stores: WeekView["stores"],
  km: (storeId: string) => number | null = () => null,
): Delivery[] {
  return [...list].sort((a, b) => {
    const byRank = rank(a) - rank(b);
    if (byRank !== 0) return byRank;
    const [ka, kb] = [km(a.storeId) ?? Infinity, km(b.storeId) ?? Infinity];
    if (ka !== kb) return ka < kb ? -1 : 1;
    return byName(stores[a.storeId], stores[b.storeId]);
  });
}

export function buildWeek(input: StoreWithDetails[], now: Date): WeekView {
  const today = todayInKyiv(now);
  const stores: WeekView["stores"] = {};
  const all: Delivery[] = [];

  for (const s of input) {
    const rules = activeRules(s);
    const nextDate = upcomingDates(s, today, 1)[0]?.date ?? null;
    stores[s.id] = {
      id: s.id,
      name: s.name,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
      ruleLabel: rules.length === 0 ? NO_SCHEDULE : rules.map(ruleLabel).join("; "),
      nextDate,
      nextDayOff: nextDate !== null && dayStatus(s.hours, nextDate, now).kind === "dayoff",
      today: dayStatus(s.hours, today, now),
    };
    all.push(...deliveriesOf(s, today, now));
  }

  const days = Array.from({ length: WEEK }, (_, i) => {
    const date = addDays(today, i);
    const deliveries = sortDeliveries(all.filter((d) => d.date === date), stores);
    return { date, deliveries, count: deliveries.filter((d) => d.verdict !== "denied").length };
  });

  const inWeek = new Set(all.map((d) => d.storeId));
  const offWeek = Object.values(stores)
    .filter((s) => !inWeek.has(s.id))
    .sort((a, b) => (a.nextDate ?? "9999").localeCompare(b.nextDate ?? "9999") || byName(a, b))
    .map((s) => s.id);

  return { today, days, stores, offWeek };
}

/** Stores missing from the shown screen's days. A store denied today has its row only on today and «Усі». */
export function notThisWeek(week: WeekView, day: ISODate | "all"): string[] {
  if (day === "all" || day === week.today) return week.offWeek;
  const expected = new Set(week.days.flatMap((d) => d.deliveries.filter((x) => x.verdict !== "denied").map((x) => x.storeId)));
  const denied = week.days[0].deliveries.filter((x) => x.verdict === "denied" && !expected.has(x.storeId));
  return [...week.offWeek, ...denied.map((x) => x.storeId)];
}
