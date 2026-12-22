import Link from "next/link";
import { Suspense } from "react";
import Icon from "@/app/_components/Icon";
import LinkIcon from "@/app/_components/LinkIcon";
import LinkPending from "@/app/_components/LinkPending";
import { listStores } from "@/lib/db/stores";
import { filterStores } from "@/lib/filter-stores";
import { shortDay } from "@/lib/labels";
import { buildWeek } from "@/lib/schedule/week";

export const dynamic = "force-dynamic";

export default async function StoresPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  return (
    <main className="page">
      <nav className="store-nav">
        <Link href="/" className="icon-btn" aria-label="Назад до завозів">
          <LinkIcon name="back" />
        </Link>
        <Link href="/stores/new" className="icon-btn" aria-label="Додати магазин">
          <LinkIcon name="plus" />
        </Link>
      </nav>
      <h1>Усі магазини</h1>
      <form method="get" action="/stores" role="search" className="search">
        <Icon name="search" />
        <label htmlFor="q" className="visually-hidden">
          Пошук за назвою або адресою
        </label>
        <input id="q" name="q" type="search" enterKeyHint="search" defaultValue={q} placeholder="Назва або адреса" />
        <button type="submit" className="visually-hidden">
          Шукати
        </button>
      </form>
      <Suspense
        key={q}
        fallback={
          <div className="store-loading" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className="placeholder" />
            ))}
          </div>
        }
      >
        <Results q={q} />
      </Suspense>
    </main>
  );
}

async function Results({ q }: { q: string }) {
  const all = await listStores();
  const week = buildWeek(all, new Date());
  const stores = filterStores(all, q).sort((a, b) => a.name.localeCompare(b.name, "uk"));

  return (
    <>
      {stores.length === 0 ? (
        <section className="blank">
          <h2>{all.length === 0 ? "Магазинів ще немає" : "Нічого не знайдено"}</h2>
          <p>{all.length === 0 ? "Додай перший магазин і дні його завозів." : "Спробуй коротше слово або назву вулиці."}</p>
          <Link href={all.length === 0 ? "/stores/new" : "/stores"} className="btn btn-solid">
            {all.length === 0 ? "Додати магазин" : "Показати всі"}
          </Link>
        </section>
      ) : (
        <ul className="stores">
          {stores.map((s) => {
            const next = week.stores[s.id].nextDate;
            return (
              <li key={s.id}>
                <Link href={`/stores/${s.id}`}>
                  <span className="row-line">
                    <span className="row-name">{s.name}</span>
                    <span className={next === week.today ? "nowrap" : "nowrap quiet"}>
                      {next ? shortDay(next, week.today) : "невідомо"}
                    </span>
                  </span>
                  {s.address && <span className="row-sub">{s.address}</span>}
                  <LinkPending />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
