"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { distanceKm, formatDistance, type LatLng } from "@/lib/geo";
import { homeHref, newStoreHref, storeHref } from "@/lib/home-params";
import { shortDay } from "@/lib/labels";
import { statusText } from "@/lib/opening-hours/day-status";
import type { Delivery } from "@/lib/schedule/week";
import Attribution from "./Attribution";
import DeliveryRow from "./DeliveryRow";
import { useGeo } from "./GeoProvider";
import Icon from "./Icon";
import LinkPending from "./LinkPending";
import MarkControls from "./MarkControls";
import StoresMap, { type Insets, type MapHandle, type MapItem, type MapMemory } from "./StoresMap";
import { DESKTOP, reducedMotion, useMedia } from "./useMedia";
import { useGoHome, useHomeParams, useLeaveStore, useStoreId, useWeek } from "./WeekContext";

const WIDE: Insets = { left: 472, top: 140, right: 96, bottom: 72 };
const PHONE: Insets = { left: 48, top: 130, right: 48, bottom: 290 };
const FAR_KM = 50;
const MOVE = { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }; // --t-move and --ease

type Notice = { kind: "denied" } | { kind: "far"; km: number; at: LatLng };

/** The card pushes the buttons above it up and down: slide them there instead of jumping. */
function slideBar(foot: HTMLDivElement) {
  const bar = foot.firstElementChild as HTMLElement;
  const height = () => foot.offsetHeight - bar.offsetTop; // above the bottom edge, whatever is animating
  let last = height();
  let run: Animation | undefined;
  const watch = new ResizeObserver(() => {
    const now = height();
    if (now === last) return;
    const midway = bar.getBoundingClientRect().top - foot.getBoundingClientRect().top - bar.offsetTop;
    const from = now - last + midway;
    last = now;
    run?.cancel();
    if (!reducedMotion()) run = bar.animate([{ translate: `0 ${from}px` }, { translate: "0 0" }], MOVE);
  });
  watch.observe(foot);
  return () => watch.disconnect();
}

export default function MapShell() {
  const desktop = useMedia(DESKTOP);
  const { week, selected, select, onlyIds, setOnlyIds } = useWeek();
  const { day, view } = useHomeParams();
  const { position, status, request } = useGeo();
  const goHome = useGoHome();
  const storePage = useStoreId();
  const leave = useLeaveStore();
  const router = useRouter();
  const map = useRef<MapHandle>(null);
  const memory: MapMemory = useRef(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [tilesOk, setTilesOk] = useState(true);

  // What the shown day means for each store: its row, or for «Усі» its nearest one this week.
  const deliveries = useMemo(() => {
    const out = new Map<string, Delivery>();
    for (const d of week.days) {
      if (day !== "all" && d.date !== day) continue;
      for (const x of d.deliveries) if (!out.has(x.storeId) && !(day === "all" && x.verdict === "denied")) out.set(x.storeId, x);
    }
    return out;
  }, [week, day]);

  const selectedId = storePage ?? selected?.id;
  const items = useMemo(
    () =>
      Object.values(week.stores).flatMap((s): MapItem[] => {
        if (s.lat === null || s.lng === null) return [];
        const d = deliveries.get(s.id);
        const isSelected = s.id === selectedId;
        let label: string | null = null;
        if (d) label = day === "all" ? shortDay(d.date, week.today) : d.verdict === "denied" ? "завозу не було" : statusText(d.status, d.date === week.today);
        else if (isSelected) label = s.nextDate ? shortDay(s.nextDate, week.today) : "без прогнозу";
        const closed = d && (d.status.kind === "closed" || d.status.kind === "dayoff" || d.verdict === "denied");
        const quiet = day === "all" ? d?.date !== week.today : !!closed;
        return [{ id: s.id, name: s.name, lat: s.lat, lng: s.lng, label, quiet, selected: isSelected }];
      }),
    [week, deliveries, selectedId, day],
  );

  const onHome = !storePage;
  const visible = desktop || (onHome && view === "map");
  // On the phone the map is made when first asked for, then only hidden: making it anew flashes grey on every return.
  const [made, setMade] = useState(false);
  if (visible && !made) setMade(true);
  if (desktop === null || !(visible || made)) return null;

  function locate() {
    setNotice(null);
    request((at) => {
      if (!at) return setNotice({ kind: "denied" });
      const km = Math.min(...items.map((i) => distanceKm(at, i)));
      if (items.length > 0 && km > FAR_KM) return setNotice({ kind: "far", km, at });
      map.current?.flyTo(at);
    });
  }

  function pick(id: string) {
    const d = deliveries.get(id);
    const date = d?.date ?? week.stores[id].nextDate ?? week.today;
    setNotice(null);
    if (storePage) return router.push(storeHref(id, { day, view }, week.today));
    if (onlyIds && !onlyIds.includes(id)) setOnlyIds(null); // its row must be in the list
    select({ id, date });
    // on a wide screen the row may be scrolled out of the panel
    requestAnimationFrame(async () => {
      const row = document.getElementById(`row-${id}-${date}`);
      if (!row) return;
      await Promise.allSettled(row.getAnimations({ subtree: true }).map((a) => a.finished)); // its full height is known only once unfolded
      if (!row.classList.contains("row-open")) return; // another pin was picked meanwhile
      row.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
    });
  }

  function showOnly(ids: string[]) {
    if (!storePage) return goHome({ day, view: "list" }, { onlyIds: ids });
    select(null);
    setOnlyIds(ids);
    leave(homeHref({ day, view }, week.today));
  }

  const card = selected && deliveries.get(selected.id);

  return (
    <div className="map-layer" style={visible ? undefined : { visibility: "hidden" }}>
      <StoresMap
        ref={map}
        items={items}
        position={position}
        insets={desktop ? WIDE : PHONE}
        memory={memory}
        onPick={pick}
        onInseparable={showOnly}
        onTiles={setTilesOk}
        onHold={(lat, lng) => router.push(newStoreHref(lat, lng))}
      />
      <div ref={slideBar} className="map-foot">
        <div className="map-bar">
          {!desktop && (
            <button type="button" className="float-btn" onClick={() => goHome({ day, view: "list" })}>
              <Icon name="list" /> Список
            </button>
          )}
          <Attribution />
          <div className="map-tools">
            {desktop && (
              <div className="float-stack">
                <button type="button" aria-label="Наблизити" onClick={() => map.current?.zoomBy(1)}>
                  <Icon name="plus" />
                </button>
                <button type="button" aria-label="Віддалити" onClick={() => map.current?.zoomBy(-1)}>
                  <Icon name="minus" />
                </button>
              </div>
            )}
            {!desktop && (
              <Link className="float-square" href="/stores/new" aria-label="Додати магазин">
                <Icon name="plus" />
                <LinkPending />
              </Link>
            )}
            <button type="button" className="float-square" aria-label="Де я" aria-busy={status === "loading"} onClick={locate} disabled={status === "loading"}>
              <Icon name="locate" />
            </button>
          </div>
        </div>
        {notice ? (
          <section className="map-card" role="status">
            <h2>{notice.kind === "far" ? "Ти далеко від магазинів" : "Браузер не показує, де ти"}</h2>
            <p>
              {notice.kind === "far"
                ? `До найближчого ${formatDistance(notice.km)}, тому карта лишається на магазинах.`
                : "Дозволь геолокацію для цього сайту в налаштуваннях браузера. Без неї працює все, крім відстані."}
            </p>
            <div className="btn-row">
              <button type="button" className="btn btn-solid" onClick={() => setNotice(null)}>
                Зрозуміло
              </button>
              {notice.kind === "far" && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    map.current?.flyTo(notice.at);
                    setNotice(null);
                  }}
                >
                  Показати мене
                </button>
              )}
            </div>
          </section>
        ) : !tilesOk ? (
          <section className="map-card" role="status">
            <h2>Карта не завантажилась</h2>
            <p>Мітки стоять на своїх місцях, але без вулиць. Список працює як завжди.</p>
            <button type="button" className="btn btn-solid" onClick={() => map.current?.retryTiles()}>
              Спробувати ще раз
            </button>
          </section>
        ) : items.length === 0 && onHome ? (
          <section className="map-card">
            <h2>На карті ще порожньо</h2>
            <p>Жоден магазин не має місця. Додай його в редагуванні магазину.</p>
            <Link className="btn btn-solid" href="/stores">
              Обрати магазин
            </Link>
          </section>
        ) : (
          !desktop &&
          selected && (
            // no key here, so the card stays in place from pin to pin; the key inside resets the mark buttons
            <section className="map-card map-card-row" aria-label="Обраний магазин">
              <div key={selected.id} className="map-card-body">
                {card ? <DeliveryRow delivery={card} as="card" /> : <StoreCard id={selected.id} />}
              </div>
            </section>
          )
        )}
      </div>
    </div>
  );
}

/** A store without a delivery on the shown day. */
function StoreCard({ id }: { id: string }) {
  const { week, marks } = useWeek();
  const params = useHomeParams();
  const s = week.stores[id];
  if (!s) return null;
  return (
    <div className="card-plain">
      <h2>{s.name}</h2>
      <p>{s.nextDate ? `Наступний завіз: ${shortDay(s.nextDate, week.today)}` : "Прогнозу ще немає"}</p>
      <MarkControls storeId={id} mine={marks[id] ?? null} />
      <div className="row-links">
        <Link href={storeHref(id, params, week.today)}>
          <Icon name="list" size={18} /> Години, графік, журнал
          <LinkPending />
        </Link>
      </div>
    </div>
  );
}
