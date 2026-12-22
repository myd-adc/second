"use client";

import { DAYS_SHORT, dayNumber, dayTitle, deliveriesWord, longDate } from "@/lib/labels";
import { homeHref, type HomeParams } from "@/lib/home-params";
import { weekdayOf } from "@/lib/schedule/dates";
import { useGoHome, useHomeParams, useWeek } from "./WeekContext";

const MAX_PIPS = 3;

export default function DayStrip() {
  const { week, select } = useWeek();
  const { day, view } = useHomeParams();
  const goHome = useGoHome();

  function link(target: HomeParams["day"]) {
    const p: HomeParams = { day: target, view };
    return {
      href: homeHref(p, week.today),
      "aria-current": day === target ? ("true" as const) : undefined,
      onClick: (e: React.MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        if (day !== target) select(null);
        goHome(p);
      },
    };
  }

  const place = day === "all" ? 0 : week.days.findIndex((d) => d.date === day) + 1;

  return (
    <nav className="strip" aria-label="День завозу">
      <span className="day-thumb" style={{ translate: `${place * 100}%` }} aria-hidden="true" />
      <a className="day" {...link("all")}>
        <span className="day-name">дні</span>
        <span className="day-num">Усі</span>
      </a>
      {week.days.map(({ date, count }) => (
        <a
          key={date}
          className={count === 0 ? "day day-empty" : "day"}
          aria-label={`${dayTitle(date, week.today)}, ${longDate(date)}: ${deliveriesWord(count)}`}
          {...link(date)}
        >
          <span className="day-name">{DAYS_SHORT[weekdayOf(date)]}</span>
          <span className="day-num">{dayNumber(date)}</span>
          <span className="day-count">
            {count > MAX_PIPS ? count : Array.from({ length: count }, (_, i) => <i key={i} />)}
          </span>
        </a>
      ))}
    </nav>
  );
}
