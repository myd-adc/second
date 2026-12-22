import { describe, expect, it } from "vitest";
import type { DayHours } from "./index";
import { dayStatus, statusText } from "./day-status";

const NOW = new Date("2026-12-22T12:20:00Z"); // Tuesday 14:20 Kyiv
const TODAY = "2026-12-22";
const week = (opens: string, closes: string): DayHours[] =>
  [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens, closes, isClosed: false }));
const off = (weekday: number): DayHours => ({ weekday, opens: null, closes: null, isClosed: true });

describe("dayStatus", () => {
  it("today: open, opens later, already closed", () => {
    expect(dayStatus(week("10:00", "20:00"), TODAY, NOW)).toEqual({ kind: "open", until: "20:00" });
    expect(dayStatus(week("16:00", "20:00"), TODAY, NOW)).toEqual({ kind: "opens", at: "16:00" });
    expect(dayStatus(week("08:00", "14:00"), TODAY, NOW)).toEqual({
      kind: "closed",
      next: { daysAhead: 1, weekday: 2, time: "08:00" },
    });
  });

  it("day off and unknown are different things", () => {
    expect(dayStatus([off(1)], TODAY, NOW)).toEqual({ kind: "dayoff", next: null });
    expect(dayStatus([], TODAY, NOW)).toEqual({ kind: "unknown" });
    expect(dayStatus([off(1)], "2026-12-23", NOW)).toEqual({ kind: "unknown" });
    expect(dayStatus([off(2)], "2026-12-23", NOW)).toEqual({ kind: "dayoff", next: null });
  });

  it("another day shows that day's hours", () => {
    expect(dayStatus(week("10:00", "20:00"), "2026-12-25", NOW)).toEqual({
      kind: "hours",
      opens: "10:00",
      closes: "20:00",
    });
  });

  it("an interval that started yesterday evening is still open after midnight", () => {
    const at0100 = new Date("2026-12-21T23:00:00Z"); // Tuesday 01:00 Kyiv
    expect(dayStatus(week("20:00", "02:00"), TODAY, at0100)).toEqual({ kind: "open", until: "02:00" });
  });
});

describe("statusText", () => {
  it("covers every state", () => {
    expect(statusText({ kind: "open", until: "20:00" }, true)).toBe("до 20:00");
    expect(statusText({ kind: "opens", at: "16:00" }, true)).toBe("з 16:00");
    expect(statusText({ kind: "closed", next: null }, true)).toBe("зачинено");
    expect(statusText({ kind: "dayoff", next: null }, true)).toBe("зачинено");
    expect(statusText({ kind: "dayoff", next: null }, false)).toBe("вихідний");
    expect(statusText({ kind: "hours", opens: "10:00", closes: "20:00" }, false)).toBe("10:00–20:00");
    expect(statusText({ kind: "unknown" }, true)).toBe("години невідомі");
  });
});
