import { describe, expect, it } from "vitest";
import type { RuleRow } from "../db/types";
import type { DeliveryEvent, Rule } from "./types";
import { upcomingDates } from "./upcoming";

const TODAY = "2026-12-22"; // Tuesday
const rr = (rule: Rule, isActive = true): RuleRow => ({ id: "r", rule, isActive, timeOfDay: null, note: "" });
const weekly = (weekday: number): Rule => ({ kind: "weekly", weekday });
const yes = (date: string): DeliveryEvent => ({ date, happened: true });
const no = (date: string): DeliveryEvent => ({ date, happened: false });
const dates = (rules: RuleRow[], events: DeliveryEvent[] = [], n = 2) =>
  upcomingDates({ rules, events }, TODAY, n).map((u) => u.date);

describe("upcomingDates", () => {
  it("merges rules in date order, one entry per date", () => {
    expect(dates([rr(weekly(4)), rr(weekly(1))], [], 4)).toEqual(["2026-12-22", "2026-12-25", "2026-12-29", "2027-01-01"]);
    expect(dates([rr(weekly(1)), rr(weekly(1))])).toEqual(["2026-12-22", "2026-12-29"]);
  });

  it("ignores inactive rules", () => {
    expect(dates([rr(weekly(1), false)])).toEqual([]);
  });

  it("«не було» today drops today", () => {
    expect(dates([rr(weekly(1))], [no("2026-12-22")])).toEqual(["2026-12-29", "2027-01-05"]);
  });

  it("«був» today keeps today", () => {
    expect(dates([rr(weekly(1))], [yes("2026-12-22")])).toEqual(["2026-12-22", "2026-12-29"]);
  });

  it("an early delivery closes the scheduled one a day later", () => {
    expect(dates([rr(weekly(2))], [yes("2026-12-22")])).toEqual(["2026-12-30", "2027-01-06"]); // Wed rule, came Tue
    expect(dates([rr(weekly(1))], [yes("2026-12-21")])).toEqual(["2026-12-29", "2027-01-05"]); // Tue rule, came Mon
  });

  it("«не було» the day before closes nothing", () => {
    expect(dates([rr(weekly(1))], [no("2026-12-21")])).toEqual(["2026-12-22", "2026-12-29"]);
  });

  it("two consecutive scheduled days: marking the first keeps the second", () => {
    expect(dates([rr(weekly(1)), rr(weekly(2))], [yes("2026-12-22")])).toEqual(["2026-12-22", "2026-12-23"]);
    expect(dates([rr(weekly(0)), rr(weekly(1))], [yes("2026-12-21")])).toEqual(["2026-12-22", "2026-12-28"]);
  });

  it("without a schedule estimates one date from the journal", () => {
    const facts = [yes("2026-12-05"), yes("2026-12-12"), yes("2026-12-19")];
    expect(upcomingDates({ rules: [], events: facts }, TODAY, 3)).toEqual([
      { date: "2026-12-26", rule: { kind: "irregular" }, source: "estimate" },
    ]);
    expect(dates([rr({ kind: "irregular" })], [yes("2026-12-08"), yes("2026-12-15"), yes("2026-12-22")])).toEqual(["2026-12-29"]);
    expect(dates([], [yes("2026-12-15")])).toEqual([]);
  });

  it("an estimate for today moves on after «не було»", () => {
    const facts = [yes("2026-12-01"), yes("2026-12-08"), yes("2026-12-15")];
    expect(dates([], facts)).toEqual(["2026-12-22"]);
    expect(dates([], [...facts, no("2026-12-22")])).toEqual(["2026-12-29"]);
  });
});
