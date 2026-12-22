"use client";

import Link from "next/link";
import { storeHref } from "@/lib/home-params";
import { DAYS_LONG, dayTitle, longDate, shortDay } from "@/lib/labels";
import { weekdayOf } from "@/lib/schedule/dates";
import { notThisWeek, sortDeliveries, type Delivery } from "@/lib/schedule/week";
import DayStrip from "./DayStrip";
import DeliveryRow from "./DeliveryRow";
import { useGeo } from "./GeoProvider";
import Icon from "./Icon";
import { useDistance, useGoHome, useHomeParams, useWeek } from "./WeekContext";

const lower = (s: string) => s.toLocaleLowerCase("uk");

export default function Home() {
  const { week, onlyIds, setOnlyIds } = useWeek();
  const { day, view } = useHomeParams();
  const km = useDistance();
  const goHome = useGoHome();
  const { status, request } = useGeo();

  const all = day === "all";
  const title = all ? "Усі завози" : dayTitle(day, week.today);
  const last = week.days[week.days.length - 1].date;
  const subtitle = all
    ? `${longDate(week.today)} – ${longDate(last)}`
    : day === week.today || title === "Завтра"
      ? `${lower(DAYS_LONG[weekdayOf(day)])}, ${longDate(day)}`
      : longDate(day);

  const only = (list: Delivery[]) => (onlyIds ? list.filter((d) => onlyIds.includes(d.storeId)) : list);
  const sorted = (list: Delivery[]) => sortDeliveries(only(list), week.stores, km);
  const shown = week.days.filter((d) => all || d.date === day);
  const rest = all || onlyIds ? [] : week.days.filter((d) => d.date !== day).flatMap((d) => sorted(d.deliveries).filter((x) => x.verdict !== "denied"));
  const empty = Object.keys(week.stores).length === 0;
  const nothing = shown.every((d) => d.deliveries.length === 0);
  const nextBusy = all ? undefined : week.days.find((d) => d.date > day && d.count > 0);
  const offWeek = notThisWeek(week, day);
  const noPlace = Object.values(week.stores).filter((s) => s.lat === null || s.lng === null);

  return (
    <main className="home" data-view={view}>
      <div className="panel">
        <header className="panel-head">
          <div>
            <h1>{title}</h1>
            <p className="subtitle">{subtitle}</p>
          </div>
          <div className="head-actions">
            <Link href="/stores" className="icon-btn" aria-label="Усі магазини, пошук">
              <Icon name="search" />
            </Link>
            <Link href="/stores/new" className="icon-btn" aria-label="Додати магазин">
              <Icon name="plus" />
            </Link>
          </div>
        </header>

        <DayStrip />

        <div className="panel-body">
          {onlyIds && (
            <p className="only-note">
              <span>Лише магазини, що стоять поруч</span>
              <button type="button" className="btn" onClick={() => setOnlyIds(null)}>
                Показати всі
              </button>
            </p>
          )}

          {empty ? (
            <section className="blank">
              <h2>Магазинів ще немає</h2>
              <p>Додай перший магазин і дні його завозів. Тоді тут з’явиться, куди йти.</p>
              <Link href="/stores/new" className="btn btn-solid">
                Додати магазин
              </Link>
            </section>
          ) : all ? (
            shown
              .filter((d) => only(d.deliveries).length > 0)
              .map((d) => (
                <section key={d.date} className="day-group">
                  <h2>
                    {dayTitle(d.date, week.today)} <span>{longDate(d.date)}</span>
                  </h2>
                  <Rows list={sorted(d.deliveries)} />
                </section>
              ))
          ) : (
            <Rows list={sorted(shown[0].deliveries)} />
          )}

          {!empty && nothing && (
            <section className="blank">
              <h2>{all ? "Цього тижня завозів не чекаємо" : "Цього дня завозів не чекаємо"}</h2>
              {nextBusy && <p>Найближчий після нього: {shortDay(nextBusy.date, week.today)}.</p>}
              {!all && (
                <div className="btn-row">
                  {day !== week.today && (
                    <button type="button" className="btn btn-solid" onClick={() => goHome({ day: week.today, view })}>
                      Показати сьогодні
                    </button>
                  )}
                  <button type="button" className="btn" onClick={() => goHome({ day: "all", view })}>
                    Усі дні
                  </button>
                </div>
              )}
            </section>
          )}

          {rest.length > 0 && (
            <section className="later">
              <h2>{day === week.today ? "Далі цього тижня" : "Інші дні тижня"}</h2>
              <ul>
                {rest.map((d) => (
                  <li key={`${d.storeId}-${d.date}`}>
                    <StoreLink id={d.storeId}>
                      {d.closedDay && "вихідний, "}
                      {shortDay(d.date, week.today)}
                      {d.trust.kind === "estimate" && ", приблизно"}
                    </StoreLink>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {offWeek.length > 0 && !onlyIds && (
            <details className="later off-week">
              <summary>
                <span>Не цього тижня</span>
                <span className="with-icon">
                  {offWeek.length} <Icon name="chevron" size={18} />
                </span>
              </summary>
              <ul>
                {offWeek.map((id) => {
                  const next = week.stores[id].nextDate;
                  return (
                    <li key={id}>
                      <StoreLink id={id}>{next ? shortDay(next, week.today) : "без прогнозу"}</StoreLink>
                    </li>
                  );
                })}
              </ul>
            </details>
          )}

          {noPlace.length > 0 && (
            <p className="no-place">
              Немає на карті:{" "}
              {noPlace.map((s, i) => (
                <span key={s.id}>
                  {i > 0 && ", "}
                  <Link href={`/stores/${s.id}/edit`}>{s.name}</Link>
                </span>
              ))}
              . Додай місце в редагуванні.
            </p>
          )}

          {!empty && (status === "idle" || status === "loading") && noPlace.length < Object.keys(week.stores).length && (
            <button type="button" className="text-btn phone-only" onClick={() => request()} disabled={status === "loading"}>
              <Icon name="locate" size={18} /> {status === "loading" ? "Визначаємо місце…" : "Показати відстань"}
            </button>
          )}
          {status === "denied" && (
            <p className="no-place phone-only" role="status">
              Браузер не показує, де ти, тому відстані немає.
            </p>
          )}
        </div>
      </div>

      {!empty && view === "list" && (
        <button type="button" className="float-btn to-map phone-only" onClick={() => goHome({ day, view: "map" })}>
          <Icon name="map" /> Карта
        </button>
      )}
    </main>
  );
}

function Rows({ list }: { list: Delivery[] }) {
  if (list.length === 0) return null;
  return (
    <ul className="rows">
      {list.map((d) => (
        <DeliveryRow key={`${d.storeId}-${d.date}`} delivery={d} />
      ))}
    </ul>
  );
}

function StoreLink({ id, children }: { id: string; children: React.ReactNode }) {
  const { week } = useWeek();
  const params = useHomeParams();
  return (
    <Link href={storeHref(id, params, week.today)} className="later-link">
      <span>{week.stores[id].name}</span>
      <span className="quiet">{children}</span>
    </Link>
  );
}
