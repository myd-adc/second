import { describe, expect, it } from "vitest";
import type { RuleRow, StoreWithDetails } from "../db/types";
import type { DayHours } from "../opening-hours";
import type { Rule } from "./types";
import { buildWeek, notThisWeek, sortDeliveries, type Delivery } from "./week";

const NOW = new Date("2026-12-22T12:20:00Z"); // Tuesday 14:20 Kyiv
const TODAY = "2026-12-22";
const all = (opens = "10:00", closes = "20:00"): DayHours[] =>
  [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens, closes, isClosed: false }));
const weekly = (weekday: number): RuleRow => ({
  id: `r${weekday}`,
  rule: { kind: "weekly", weekday } as Rule,
  isActive: true,
  timeOfDay: null,
  note: "",
});
const store = (id: string, over: Partial<StoreWithDetails> = {}): StoreWithDetails => ({
  id,
  name: id,
  address: null,
  lat: null,
  lng: null,
  notes: null,
  createdBy: "u",
  hours: all(),
  rules: [],
  events: [],
  ...over,
});
const day = (w: ReturnType<typeof buildWeek>, date: string) => w.days.find((d) => d.date === date)!;

describe("buildWeek", () => {
  it("has seven days from today and puts a store on each of its days", () => {
    const w = buildWeek([store("a", { rules: [weekly(1), weekly(4)] })], NOW);
    expect(w.today).toBe(TODAY);
    expect(w.days.map((d) => d.date)).toEqual([
      "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28",
    ]);
    expect(w.days.map((d) => d.count)).toEqual([1, 0, 0, 1, 0, 0, 0]);
    expect(day(w, "2026-12-25").deliveries[0].status).toEqual({ kind: "hours", opens: "10:00", closes: "20:00" });
    expect(w.stores.a.nextDate).toBe(TODAY);
    expect(w.stores.a.ruleLabel).toBe("щотижня, вт; щотижня, пт");
  });

  it("an unscheduled «був» today shows up as confirmed", () => {
    const w = buildWeek([store("a", { rules: [weekly(4)], events: [{ date: TODAY, happened: true }] })], NOW);
    expect(day(w, TODAY).deliveries).toMatchObject([{ storeId: "a", verdict: "confirmed" }]);
    expect(day(w, TODAY).count).toBe(1);
  });

  it("a scheduled «не було» stays as a row but is not counted, and the next date moves on", () => {
    const w = buildWeek([store("a", { rules: [weekly(1)], events: [{ date: TODAY, happened: false }] })], NOW);
    expect(day(w, TODAY).deliveries).toMatchObject([{ storeId: "a", verdict: "denied" }]);
    expect(day(w, TODAY).count).toBe(0);
    expect(w.stores.a.nextDate).toBe("2026-12-29");
    expect(w.offWeek).toEqual([]);
  });

  it("says when the next delivery falls on a day off, even beyond this week", () => {
    const sundayOff = all().map((h) => (h.weekday === 6 ? { ...h, isClosed: true } : h));
    const w = buildWeek(
      [
        store("off", { hours: sundayOff, rules: [weekly(6)] }),
        store("far", { hours: sundayOff, rules: [{ ...weekly(6), rule: { kind: "every_n_weeks", weekday: 6, intervalWeeks: 2, anchorDate: "2027-01-03" } as unknown as Rule }] }),
        store("on", { rules: [weekly(6)] }),
        store("none"),
      ],
      NOW,
    );
    expect(Object.values(w.stores).map((s) => [s.id, s.nextDayOff])).toEqual([["off", true], ["far", true], ["on", false], ["none", false]]);
  });

  it("an unscheduled «не було» adds no row", () => {
    const w = buildWeek([store("a", { rules: [weekly(4)], events: [{ date: TODAY, happened: false }] })], NOW);
    expect(day(w, TODAY).deliveries).toEqual([]);
  });

  it("warns about a delivery on a day off, but not when the hours are unknown", () => {
    const hours = all().map((h) => (h.weekday === 1 ? { ...h, opens: null, closes: null, isClosed: true } : h));
    const w = buildWeek([store("a", { rules: [weekly(1)], hours }), store("b", { rules: [weekly(1)], hours: [] })], NOW);
    expect(day(w, TODAY).deliveries.map((d) => [d.storeId, d.closedDay])).toEqual([["b", false], ["a", true]]);
  });

  it("no store disappears: it is on some day or in offWeek", () => {
    const stores = [
      store("weekly", { rules: [weekly(3)] }),
      store("none"),
      store("far", {
        rules: [{ ...weekly(3), rule: { kind: "every_n_weeks", weekday: 3, intervalWeeks: 4, anchorDate: "2026-12-10" } }],
      }),
    ];
    const w = buildWeek(stores, NOW);
    expect(w.offWeek).toEqual(["far", "none"]); // the known date first
    expect(w.stores.far.nextDate).toBe("2027-01-07");
    expect(w.stores.none.nextDate).toBeNull();
    const seen = new Set([...w.offWeek, ...w.days.flatMap((d) => d.deliveries.map((x) => x.storeId))]);
    expect(seen).toEqual(new Set(["weekly", "none", "far"]));
  });
});

describe("sortDeliveries", () => {
  const stores = Object.fromEntries(
    ["Аїст", "Бриз", "Верба", "Гурт", "Дім"].map((n) => [n, buildWeek([store(n)], NOW).stores[n]]),
  );
  const d = (storeId: string, status: Delivery["status"], verdict: Delivery["verdict"] = null): Delivery => ({
    storeId, date: TODAY, trust: { kind: "never" }, status, closedDay: false, verdict,
  });
  const open = { kind: "open", until: "20:00" } as const;

  it("open first, then unknown, then closed, then denied", () => {
    const list = [d("Аїст", open, "denied"), d("Бриз", { kind: "closed", next: null }), d("Верба", { kind: "unknown" }), d("Гурт", { kind: "opens", at: "16:00" })];
    expect(sortDeliveries(list, stores).map((x) => x.storeId)).toEqual(["Гурт", "Верба", "Бриз", "Аїст"]);
  });

  it("within a group by distance, then stores without distance by name", () => {
    const list = [d("Аїст", open), d("Бриз", open), d("Верба", open), d("Гурт", open)];
    const km = (id: string) => ({ Верба: 1, Гурт: 0.5 })[id] ?? null;
    expect(sortDeliveries(list, stores, km).map((x) => x.storeId)).toEqual(["Гурт", "Верба", "Аїст", "Бриз"]);
    expect(sortDeliveries(list, stores).map((x) => x.storeId)).toEqual(["Аїст", "Бриз", "Верба", "Гурт"]);
  });
});

describe("notThisWeek", () => {
  it("on another day also names a store whose only delivery was denied today", () => {
    const denied = { events: [{ date: TODAY, happened: false }] };
    const w = buildWeek(
      [store("once", { rules: [weekly(1)], ...denied }), store("twice", { rules: [weekly(1), weekly(4)], ...denied }), store("none")],
      NOW,
    );
    expect(notThisWeek(w, TODAY)).toEqual(["none"]);
    expect(notThisWeek(w, "all")).toEqual(["none"]);
    expect(notThisWeek(w, "2026-12-23")).toEqual(["none", "once"]);
  });
});
