import { notFound } from "next/navigation";
import TrustLine from "@/app/_components/TrustLine";
import { getJournal } from "@/lib/db/events";
import { getStore } from "@/lib/db/stores";
import { DAYS_SHORT, ddmm, groupHours } from "@/lib/labels";
import { isUuid } from "@/lib/mark-input";
import { weekdayOf } from "@/lib/schedule/dates";
import { ruleLabel } from "@/lib/schedule/rule-label";
import { todayInKyiv } from "@/lib/schedule/today";
import { trustOf } from "@/lib/schedule/trust";
import { upcomingDates } from "@/lib/schedule/upcoming";
import CancelMarkButton from "./_components/CancelMarkButton";

export const dynamic = "force-dynamic";

const NEXT_DATES = 4;

export default async function StorePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [store, journal] = await Promise.all([getStore(id), getJournal(id, 10)]);
  if (!store) notFound();

  const today = todayInKyiv(new Date());
  const upcoming = upcomingDates(store, today, NEXT_DATES + 1);
  const next = upcoming[0];
  const later = upcoming.filter((u) => u.date !== today).slice(0, NEXT_DATES);
  const activeRules = store.rules.filter((r) => r.isActive);
  const trust = trustOf(next?.rule ?? activeRules[0]?.rule ?? { kind: "irregular" }, store.events, today);

  return (
    <div className="store-details">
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
  );
}
