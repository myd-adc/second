"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import Icon from "@/app/_components/Icon";
import LinkIcon from "@/app/_components/LinkIcon";
import StoreHeaderMap from "@/app/_components/StoreHeaderMap";
import { useWeek } from "@/app/_components/WeekContext";
import { routeHref } from "@/lib/geo";
import { nextOpeningText, shortDay } from "@/lib/labels";
import type { DayStatus } from "@/lib/opening-hours/day-status";
import BackLink from "./BackLink";
import MarkPanel from "./MarkPanel";
import StoreDistance from "./StoreDistance";

function openText(s: DayStatus): string {
  switch (s.kind) {
    case "open":
      return `Відчинено до ${s.until}`;
    case "opens":
      return `Відчиниться о ${s.at}`;
    case "closed":
      return s.next ? `Уже зачинено, відчиниться ${nextOpeningText(s.next)}` : "Уже зачинено";
    case "dayoff":
      return s.next ? `Сьогодні вихідний, відчиниться ${nextOpeningText(s.next)}` : "Сьогодні вихідний";
    default:
      return "Години на сьогодні невідомі";
  }
}

/** The part of the store page the browser already knows from the map: it shows at once, the rest loads into it. */
export default function StoreShell({ children }: { children: React.ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { week } = useWeek();
  const store = week.stores[id];
  if (!store) return children; // an unknown address: the page itself answers «not found»

  const confirmed = week.days[0].deliveries.some((d) => d.storeId === id && d.verdict === "confirmed");
  const headline = confirmed
    ? "Завіз сьогодні підтвердили"
    : store.nextDate
      ? `Завіз ${shortDay(store.nextDate, week.today)}`
      : "Прогнозу ще немає";
  const { lat, lng } = store;
  const hasPlace = lat !== null && lng !== null;

  return (
    <main className={hasPlace ? "store-page has-map" : "store-page"}>
      {hasPlace && <StoreHeaderMap lat={lat} lng={lng} label={headline} />}
      <div className="panel">
        <nav className="store-nav">
          <BackLink />
          <Link href={`/stores/${id}/edit`} className="icon-btn" aria-label="Редагувати магазин">
            <LinkIcon name="edit" />
          </Link>
        </nav>
        <header className="store-head">
          <div>
            <h1>{store.name}</h1>
            {store.address && <p className="subtitle">{store.address}</p>}
          </div>
          {hasPlace && (
            <a
              className="icon-btn icon-btn-filled"
              href={routeHref(lat, lng)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Маршрут"
            >
              <Icon name="route" />
            </a>
          )}
        </header>
        <p className="store-state">
          <strong>{headline}</strong>
          {store.nextDayOff && (
            <span className="with-icon strong">
              <Icon name="alert" size={16} /> у цей день вихідний
            </span>
          )}
          <span>
            {openText(store.today)}
            <StoreDistance id={id} />
          </span>
        </p>

        <MarkPanel key={id} storeId={id} today={week.today} />

        {children}
      </div>
    </main>
  );
}
