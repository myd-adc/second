import type { Rule } from "./types";

const WEEKDAY_SHORT = ["пн", "вт", "ср", "чт", "пт", "сб", "нд"];
export const NO_SCHEDULE = "без графіка";

export function ruleLabel(rule: Rule): string {
  switch (rule.kind) {
    case "weekly":
      return `щотижня, ${WEEKDAY_SHORT[rule.weekday]}`;
    case "every_n_weeks": {
      const word = rule.intervalWeeks >= 5 ? "тижнів" : "тижні";
      return `кожні ${rule.intervalWeeks} ${word}, ${WEEKDAY_SHORT[rule.weekday]}`;
    }
    case "monthly_nth":
      return rule.nth === -1
        ? `останній ${WEEKDAY_SHORT[rule.weekday]} місяця`
        : `кожен ${rule.nth}-й ${WEEKDAY_SHORT[rule.weekday]} місяця`;
    case "irregular":
      return NO_SCHEDULE;
  }
}
