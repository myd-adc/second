import { describe, expect, it } from "vitest";
import type { DeliveryEvent, Rule } from "./types";
import { trustOf, trustText } from "./trust";

const TODAY = "2026-12-22"; // Tuesday
const TUE: Rule = { kind: "weekly", weekday: 1 };
const yes = (date: string): DeliveryEvent => ({ date, happened: true });
const no = (date: string): DeliveryEvent => ({ date, happened: false });

describe("trustOf", () => {
  it("scores only the dates somebody checked", () => {
    const events = [yes("2026-12-15"), yes("2026-12-08"), no("2026-12-01"), yes("2026-11-24"), yes("2026-11-17")];
    expect(trustOf(TUE, events, TODAY)).toEqual({ kind: "score", matched: 4, checked: 5 });
    expect(trustOf(TUE, [yes("2026-12-15")], TODAY)).toEqual({ kind: "score", matched: 1, checked: 1 });
    expect(trustOf(TUE, [no("2026-12-15")], TODAY)).toEqual({ kind: "score", matched: 0, checked: 1 });
  });

  it("a delivery one day off still counts as a match", () => {
    expect(trustOf(TUE, [yes("2026-12-16")], TODAY)).toEqual({ kind: "score", matched: 1, checked: 1 });
  });

  it("never marked is not stale", () => {
    expect(trustOf(TUE, [], TODAY)).toEqual({ kind: "never" });
  });

  it("fresh marks away from the schedule: schedule not checked", () => {
    expect(trustOf(TUE, [yes("2026-12-18")], TODAY)).toEqual({ kind: "unchecked" });
  });

  it("old marks are stale, exactly at the threshold they are not", () => {
    expect(trustOf(TUE, [yes("2026-12-01")], TODAY)).toEqual({ kind: "stale" });
    expect(trustOf(TUE, [yes("2026-12-08")], TODAY).kind).toBe("score"); // 14 days
  });

  it("covers every_n_weeks and monthly_nth", () => {
    const biweekly: Rule = { kind: "every_n_weeks", weekday: 2, intervalWeeks: 2, anchorDate: "2026-12-09" };
    expect(trustOf(biweekly, [yes("2026-12-09"), no("2026-11-25")], TODAY)).toEqual({
      kind: "score",
      matched: 1,
      checked: 2,
    });
    const lastFri: Rule = { kind: "monthly_nth", weekday: 4, nth: -1 };
    expect(trustOf(lastFri, [yes("2026-11-27")], TODAY)).toEqual({ kind: "score", matched: 1, checked: 1 });
  });

  it("no schedule: the date is an estimate", () => {
    expect(trustOf({ kind: "irregular" }, [yes("2026-12-15")], TODAY)).toEqual({ kind: "estimate" });
  });
});

describe("trustText", () => {
  it("has a text for every kind", () => {
    expect(trustText({ kind: "score", matched: 4, checked: 5 })).toBe("графік справдився 4 з 5");
    expect(trustText({ kind: "unchecked" })).toBe("графік ще не перевіряли");
    expect(trustText({ kind: "never" })).toBe("ще не підтверджували");
    expect(trustText({ kind: "stale" })).toBe("давно не підтверджували");
    expect(trustText({ kind: "estimate" })).toBe("дата приблизна, за журналом");
  });
});
