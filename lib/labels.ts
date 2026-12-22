import type { DayHours } from "./opening-hours";
import type { NextOpening } from "./opening-hours/next-open";
import { daysBetween, weekdayOf } from "./schedule/dates";
import type { ISODate } from "./schedule/types";

export const DAYS_SHORT = ["пн", "вт", "ср", "чт", "пт", "сб", "нд"];
export const DAYS_LONG = ["Понеділок", "Вівторок", "Середа", "Четвер", "П’ятниця", "Субота", "Неділя"];
const MONTHS = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];

export const dayNumber = (d: ISODate): number => Number(d.slice(8, 10));

export function longDate(d: ISODate): string {
  return `${dayNumber(d)} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
}

export function ddmm(d: ISODate): string {
  return `${d.slice(8, 10)}.${d.slice(5, 7)}`;
}

export function dayTitle(d: ISODate, today: ISODate): string {
  const n = daysBetween(today, d);
  return n === 0 ? "Сьогодні" : n === 1 ? "Завтра" : DAYS_LONG[weekdayOf(d)];
}

export function shortDay(d: ISODate, today: ISODate): string {
  const n = daysBetween(today, d);
  if (n === 0) return "сьогодні";
  if (n === 1) return "завтра";
  return n > 1 && n < 7 ? `${DAYS_SHORT[weekdayOf(d)]} ${dayNumber(d)}` : longDate(d);
}

export function nextOpeningText(n: NextOpening): string {
  const time = n.time.replace(/^0/, "");
  if (n.daysAhead === 0) return `сьогодні з ${time}`;
  if (n.daysAhead === 1) return `завтра з ${time}`;
  return `у ${DAYS_SHORT[n.weekday]} з ${time}`;
}

export function deliveriesWord(n: number): string {
  if (n === 0) return "завозів немає";
  const [d, h] = [n % 10, n % 100];
  if (d === 1 && h !== 11) return `${n} завіз`;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? `${n} завози` : `${n} завозів`;
}

export type HoursGroup = { label: string; text: string; weekdays: number[] };

function hoursText(h: DayHours | undefined): string {
  if (!h) return "невідомо";
  if (h.isClosed) return "вихідний";
  return h.opens === null || h.closes === null ? "невідомо" : `${h.opens}–${h.closes}`;
}

/** The week's hours with equal neighbouring days folded together. */
export function groupHours(hours: DayHours[]): HoursGroup[] {
  const out: HoursGroup[] = [];
  for (let d = 0; d < 7; d++) {
    const text = hoursText(hours.find((h) => h.weekday === d));
    const last = out.at(-1);
    if (last?.text === text) last.weekdays.push(d);
    else out.push({ label: "", text, weekdays: [d] });
  }
  for (const g of out) {
    const [first, last] = [DAYS_LONG[g.weekdays[0]], DAYS_LONG[g.weekdays.at(-1)!]];
    g.label = first === last ? first : `${first} – ${last.toLocaleLowerCase("uk")}`;
  }
  return out;
}
