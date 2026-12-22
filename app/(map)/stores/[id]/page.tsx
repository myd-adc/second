import Link from "next/link";
import { notFound } from "next/navigation";
import Icon from "@/app/_components/Icon";
import StoreHeaderMap from "@/app/_components/StoreHeaderMap";
import TrustLine from "@/app/_components/TrustLine";
import { getJournal } from "@/lib/db/events";
import { getStore } from "@/lib/db/stores";
import { routeHref } from "@/lib/geo";
import { DAYS_SHORT, ddmm, groupHours, nextOpeningText, shortDay } from "@/lib/labels";
import { isUuid } from "@/lib/mark-input";
import { dayStatus } from "@/lib/opening-hours/day-status";
import { weekdayOf } from "@/lib/schedule/dates";
import { ruleLabel } from "@/lib/schedule/rule-label";
import { todayInKyiv } from "@/lib/schedule/today";
import { trustOf } from "@/lib/schedule/trust";
import { upcomingDates } from "@/lib/schedule/upcoming";
import BackLink from "./_components/BackLink";
import CancelMarkButton from "./_components/CancelMarkButton";
import MarkPanel from "./_components/MarkPanel";
import StoreDistance from "./_components/StoreDistance";

export const dynamic = "force-dynamic";

const NEXT_DATES = 4;

function openText(s: ReturnType<typeof dayStatus>): string {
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

export default async function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const store = await getStore(id);
  if (!store) notFound();

  const now = new Date();
  const today = todayInKyiv(now);
  const journal = await getJournal(id, 10);
  const upcoming = upcomingDates(store, today, NEXT_DATES + 1);
  const next = upcoming[0];
  const later = upcoming.filter((u) => u.date !== today).slice(0, NEXT_DATES);
  const activeRules = store.rules.filter((r) => r.isActive);
  const trust = trustOf(next?.rule ?? activeRules[0]?.rule ?? { kind: "irregular" }, store.events, today);
  const mark = store.events.find((e) => e.date === today);
  const headline = mark?.happened
    ? "Завіз сьогодні підтвердили"
    : next
      ? `Завіз ${shortDay(next.date, today)}`
      : "Прогнозу ще немає";
  const offNext = next && dayStatus(store.hours, next.date, now).kind === "dayoff";
  const hasPlace = store.lat !== null && store.lng !== null;

  return (
    <main className={hasPlace ? "store-page has-map" : "store-page"}>
      {hasPlace && <StoreHeaderMap lat={store.lat!} lng={store.lng!} label={headline} />}
      <div className="panel">
        <nav className="store-nav">
          <BackLink />
          <Link href={`/stores/${store.id}/edit`} className="icon-btn" aria-label="Редагувати магазин">
            <Icon name="edit" />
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
              href={routeHref(store.lat!, store.lng!)}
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
          {offNext && (
            <span className="with-icon strong">
              <Icon name="alert" size={16} /> у цей день вихідний
            </span>
          )}
          <span>
            {openText(dayStatus(store.hours, today, now))}
            <StoreDistance id={store.id} />
          </span>
        </p>

        <MarkPanel storeId={store.id} today={today} />

        <section className="block">
          <h2>Наступні завози</h2>
          {later.length > 0 && (
            <ul className="next-dates">
              {later.map((u) => (
                <li key={u.date}>
                  <span>{DAYS_SHORT[weekdayOf(u.date)]}</span>
                  {ddmm(u.date)}
                </li>
              ))}
            </ul>
          )}
          {activeRules.length === 0 ? (
            <p className="row-sub">
              {next ? "Графіка немає, дата приблизна, за журналом." : "Графіка немає. Після трьох відміток «Завіз був» з’явиться приблизна дата."}
            </p>
          ) : (
            <ul className="rule-lines row-sub">
              {activeRules.map((r) => (
                <li key={r.id}>
                  {ruleLabel(r.rule)}
                  {r.timeOfDay && `, зазвичай о ${r.timeOfDay}`}
                  {r.note && `, ${r.note}`}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="block">
          <div className="block-head">
            <h2>Журнал</h2>
            {trust.kind !== "estimate" && (
              <span className="row-sub">
                <TrustLine trust={trust} />
              </span>
            )}
          </div>
          {journal.length === 0 ? (
            <p className="row-sub">Ще немає відміток</p>
          ) : (
            <ul className="journal">
              {journal.map((e) => (
                <li key={e.id}>
                  <span className="quiet">{ddmm(e.date)}</span>
                  <span>
                    {e.happened ? "Завіз був" : "Завозу не було"}
                    {e.note && <>, {e.note}</>}
                  </span>
                  <span className="quiet journal-who">
                    {e.reportedByMe ? "ти" : e.reporterName}
                    {e.reportedByMe && e.date !== today && (
                      <CancelMarkButton storeId={store.id} entryId={e.id} label={ddmm(e.date)} />
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="block">
          <h2>Години роботи</h2>
          <ul className="hours">
            {groupHours(store.hours).map((g) => (
              <li key={g.label} className={g.weekdays.includes(weekdayOf(today)) ? "hours-today" : undefined}>
                <span>{g.label}</span>
                <span>{g.text}</span>
              </li>
            ))}
          </ul>
        </section>

        {store.notes && (
          <section className="block">
            <h2>Нотатки</h2>
            <p className="notes">{store.notes}</p>
          </section>
        )}
      </div>
    </main>
  );
}
