import { describe, expect, it } from "vitest";
import { ruleLabel } from "./rule-label";

describe("ruleLabel", () => {
  it("weekly", () => {
    expect(ruleLabel({ kind: "weekly", weekday: 0 })).toBe("щотижня, пн");
  });
  it("every_n_weeks", () => {
    const base = { kind: "every_n_weeks" as const, weekday: 2, anchorDate: "2026-10-07" };
    expect(ruleLabel({ ...base, intervalWeeks: 2 })).toBe("кожні 2 тижні, ср");
    expect(ruleLabel({ ...base, intervalWeeks: 4 })).toBe("кожні 4 тижні, ср");
    expect(ruleLabel({ ...base, intervalWeeks: 5 })).toBe("кожні 5 тижнів, ср");
  });
  it("monthly_nth", () => {
    expect(ruleLabel({ kind: "monthly_nth", weekday: 3, nth: 1 })).toBe("кожен 1-й чт місяця");
    expect(ruleLabel({ kind: "monthly_nth", weekday: 3, nth: 2 })).toBe("кожен 2-й чт місяця");
    expect(ruleLabel({ kind: "monthly_nth", weekday: 3, nth: 4 })).toBe("кожен 4-й чт місяця");
    expect(ruleLabel({ kind: "monthly_nth", weekday: 3, nth: -1 })).toBe("останній чт місяця");
  });
  it("irregular", () => {
    expect(ruleLabel({ kind: "irregular" })).toBe("без графіка");
  });
  it("all weekday names", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((weekday) => ruleLabel({ kind: "weekly", weekday }))).toEqual(
      ["пн", "вт", "ср", "чт", "пт", "сб", "нд"].map((d) => `щотижня, ${d}`),
    );
  });
});
