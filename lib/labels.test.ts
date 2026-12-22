import { describe, expect, it } from "vitest";
import type { DayHours } from "./opening-hours";
import { dayTitle, deliveriesWord, groupHours, longDate, nextOpeningText, shortDay } from "./labels";

const TODAY = "2026-12-22"; // Tuesday

describe("dates", () => {
  it("dayTitle", () => {
    expect(["2026-12-22", "2026-12-23", "2026-12-25"].map((d) => dayTitle(d, TODAY))).toEqual(["Сьогодні", "Завтра", "П’ятниця"]);
  });
  it("shortDay: relative, weekday within the week, full date beyond", () => {
    expect(["2026-12-22", "2026-12-23", "2026-12-28", "2027-01-07"].map((d) => shortDay(d, TODAY))).toEqual([
      "сьогодні", "завтра", "пн 28", "7 січня",
    ]);
  });
  it("longDate", () => {
    expect(longDate("2026-12-05")).toBe("5 грудня");
  });
  it("nextOpeningText", () => {
    expect(nextOpeningText({ daysAhead: 1, weekday: 2, time: "08:00" })).toBe("завтра з 8:00");
    expect(nextOpeningText({ daysAhead: 3, weekday: 4, time: "10:00" })).toBe("у пт з 10:00");
    expect(nextOpeningText({ daysAhead: 0, weekday: 1, time: "16:30" })).toBe("сьогодні з 16:30");
  });
  it("deliveriesWord follows Ukrainian plural rules", () => {
    expect([0, 1, 2, 5, 11, 12, 21, 22].map(deliveriesWord)).toEqual([
      "завозів немає", "1 завіз", "2 завози", "5 завозів", "11 завозів", "12 завозів", "21 завіз", "22 завози",
    ]);
  });
});

describe("groupHours", () => {
  const h = (weekday: number, opens: string | null, closes: string | null): DayHours => ({
    weekday, opens, closes, isClosed: opens === null,
  });
  it("folds equal neighbours; a missing day is «невідомо»", () => {
    const hours = [0, 1, 2, 3, 4].map((d) => h(d, "10:00", "20:00")).concat(h(6, null, null));
    expect(groupHours(hours)).toEqual([
      { label: "Понеділок – п’ятниця", text: "10:00–20:00", weekdays: [0, 1, 2, 3, 4] },
      { label: "Субота", text: "невідомо", weekdays: [5] },
      { label: "Неділя", text: "вихідний", weekdays: [6] },
    ]);
  });
  it("nothing known gives one group", () => {
    expect(groupHours([])).toEqual([{ label: "Понеділок – неділя", text: "невідомо", weekdays: [0, 1, 2, 3, 4, 5, 6] }]);
  });
});
