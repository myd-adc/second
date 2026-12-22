"use client";

import Link from "next/link";
import { formatDistance, routeHref } from "@/lib/geo";
import { storeHref } from "@/lib/home-params";
import { nextOpeningText, shortDay } from "@/lib/labels";
import { statusText } from "@/lib/opening-hours/day-status";
import type { Delivery } from "@/lib/schedule/week";
import Fold from "./Fold";
import Icon from "./Icon";
import LinkPending from "./LinkPending";
import MarkControls from "./MarkControls";
import TrustLine from "./TrustLine";
import { useDistance, useHomeParams, useWeek } from "./WeekContext";

/** A store on one day. As a list item it folds; as the card on the phone map it is always open. */
export default function DeliveryRow({ delivery: d, as = "item" }: { delivery: Delivery; as?: "item" | "card" }) {
  const { week, marks, selected, select, failures } = useWeek();
  const params = useHomeParams();
  const km = useDistance()(d.storeId);
  const store = week.stores[d.storeId];
  const isToday = d.date === week.today;
  const denied = d.verdict === "denied";
  const open = as === "card" || (selected?.id === d.storeId && selected.date === d.date);

  const reopens = d.status.kind === "closed" || d.status.kind === "dayoff" ? d.status.next : null;
  let status = statusText(d.status, isToday);
  let sub = km === null ? "" : formatDistance(km);
  if (denied) {
    status = store.nextDate ? shortDay(store.nextDate, week.today) : "без прогнозу";
    sub = store.nextDate ? "наступний завіз" : "";
  } else if (reopens) {
    sub = nextOpeningText(reopens);
  }
  const quiet = denied || d.status.kind === "closed" || d.status.kind === "dayoff" || d.status.kind === "unknown";

  const head = (
    <>
      <span className="row-line">
        <span className="row-name">{store.name}</span>
        <span className={quiet ? "row-status quiet" : "row-status"}>{status}</span>
      </span>
      {(store.address || sub) && (
        <span className="row-line row-sub">
          <span>{store.address}</span>
          <span className="nowrap">{sub}</span>
        </span>
      )}
      <span className="row-sub">
        {denied ? (
          "сьогодні завозу не було"
        ) : d.verdict === "confirmed" ? (
          <span className="with-icon strong">
            <Icon name="check" size={16} /> завіз підтвердили
          </span>
        ) : d.closedDay ? (
          <span className="with-icon strong">
            <Icon name="alert" size={16} /> у цей день вихідний
          </span>
        ) : (
          <TrustLine trust={d.trust} />
        )}
      </span>
    </>
  );

  const more = (
    <div className="row-more">
      {!isToday && <p className="row-sub">Завезли вже сьогодні? Відміть:</p>}
      <MarkControls
        storeId={d.storeId}
        mine={marks[d.storeId] ?? null}
        // keep this row open: otherwise the next best store would open under the same finger
        onStart={() => select({ id: d.storeId, date: d.date })}
      />
      <div className="row-links">
        {store.lat !== null && store.lng !== null && (
          <a href={routeHref(store.lat, store.lng)} target="_blank" rel="noopener noreferrer">
            <Icon name="route" size={18} /> Маршрут
          </a>
        )}
        <Link href={storeHref(d.storeId, params, week.today)}>
          <Icon name="list" size={18} /> Години, графік, журнал
          <LinkPending />
        </Link>
      </div>
    </div>
  );

  const className = `row${open && as === "item" ? " row-open" : ""}${denied ? " row-denied" : ""}`;
  const body = (
    <>
      {as === "item" ? (
        <button
          type="button"
          className="row-head"
          aria-expanded={open}
          onClick={() => select(open ? null : { id: d.storeId, date: d.date })}
        >
          {head}
        </button>
      ) : (
        <div className="row-head">{head}</div>
      )}
      {as === "item" ? <Fold open={open}>{more}</Fold> : more}
      {!open && failures[d.storeId] && (
        <p role="alert" className="error-text row-failure">
          {failures[d.storeId]}
        </p>
      )}
    </>
  );
  return as === "item" ? (
    <li id={`row-${d.storeId}-${d.date}`} className={className}>
      {body}
    </li>
  ) : (
    <div className={className}>{body}</div>
  );
}
