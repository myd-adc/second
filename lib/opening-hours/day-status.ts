import { weekdayOf } from "../schedule/dates";
import type { ISODate } from "../schedule/types";
import { closesAt, kyivParts, type DayHours } from "./index";
import { nextOpening, type NextOpening } from "./next-open";

export type DayStatus =
  | { kind: "open"; until: string } // today only
  | { kind: "opens"; at: string } // today only, not open yet
  | { kind: "closed"; next: NextOpening | null } // today only, already closed
  | { kind: "dayoff"; next: NextOpening | null }
  | { kind: "hours"; opens: string; closes: string } // any other day
  | { kind: "unknown" };

/** What a store's hours mean for one date. A missing row is «unknown», never «closed». */
export function dayStatus(hours: DayHours[], date: ISODate, now: Date): DayStatus {
  const isToday = kyivParts(now).date === date;
  if (isToday) {
    const until = closesAt(hours, now); // also covers an interval that started yesterday evening
    if (until !== null) return { kind: "open", until };
  }

  const row = hours.find((h) => h.weekday === weekdayOf(date));
  if (!row) return { kind: "unknown" };
  if (row.isClosed) return { kind: "dayoff", next: isToday ? nextOpening(hours, now) : null };
  if (row.opens === null || row.closes === null) return { kind: "unknown" };
  if (!isToday) return { kind: "hours", opens: row.opens, closes: row.closes };

  const next = nextOpening(hours, now);
  return next?.daysAhead === 0 ? { kind: "opens", at: next.time } : { kind: "closed", next };
}

export function statusText(s: DayStatus, isToday: boolean): string {
  switch (s.kind) {
    case "open":
      return `до ${s.until}`;
    case "opens":
      return `з ${s.at}`;
    case "closed":
      return "зачинено";
    case "dayoff":
      return isToday ? "зачинено" : "вихідний";
    case "hours":
      return `${s.opens}–${s.closes}`;
    case "unknown":
      return "години невідомі";
  }
}
