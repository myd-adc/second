"use client";

import { useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type RefObject } from "react";
import type { MyMarks } from "@/lib/db/events";
import { distanceKm } from "@/lib/geo";
import { homeHref, parseHomeParams, type HomeParams } from "@/lib/home-params";
import type { ISODate } from "@/lib/schedule/types";
import { sortDeliveries, type WeekView } from "@/lib/schedule/week";
import { useGeo } from "./GeoProvider";

/** One row of one day: a store can be due twice a week, so the id alone is not enough. */
export type Selected = { id: string; date: ISODate };

type Value = {
  week: WeekView;
  marks: MyMarks;
  selected: Selected | null;
  select: (s: Selected | null) => void;
  /** Stores of a pin group that no zoom level can pull apart. */
  onlyIds: string[] | null;
  setOnlyIds: (ids: string[] | null) => void;
  /** Marks that were not saved, by store: the row may be closed by the time the answer comes. */
  failures: Record<string, string | null>;
  setFailure: (storeId: string, text: string | null) => void;
  /** The day last asked for by a tap, as opposed to a page load or the browser's back button. */
  tappedDayRef: RefObject<HomeParams["day"] | null>;
};

const Ctx = createContext<Value | null>(null);

export function useWeek(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWeek outside WeekProvider");
  return v;
}

export function useHomeParams(): HomeParams {
  const q = useSearchParams();
  const { week } = useWeek();
  return parseHomeParams({ day: q.get("day") ?? undefined, view: q.get("view") ?? undefined }, week.today);
}

/** Day and view are only a lens on data that is already here: change the URL without a server round trip. */
export function useGoHome() {
  const { week, select, setOnlyIds, tappedDayRef } = useWeek();
  return useCallback(
    (p: HomeParams, keep?: { onlyIds: string[] }) => {
      tappedDayRef.current = p.day;
      window.history.pushState(null, "", homeHref(p, week.today));
      setOnlyIds(keep?.onlyIds ?? null);
      if (keep) select(null);
    },
    [week.today, select, setOnlyIds, tappedDayRef],
  );
}

export function useDistance(): (storeId: string) => number | null {
  return useDistanceIn(useWeek().week);
}

function useDistanceIn(week: WeekView): (storeId: string) => number | null {
  const { position } = useGeo();
  return useCallback(
    (id: string) => {
      const s = week.stores[id];
      return !position || !s || s.lat === null || s.lng === null ? null : distanceKm(position, { lat: s.lat, lng: s.lng });
    },
    [week, position],
  );
}

export default function WeekProvider({ week, marks, children }: { week: WeekView; marks: MyMarks; children: React.ReactNode }) {
  // undefined = not touched yet: the best store of today is open, so «where to go» needs no tap
  const [picked, select] = useState<Selected | null | undefined>(undefined);
  const [onlyIds, setOnlyIds] = useState<string[] | null>(null);
  const [failures, setFailures] = useState<Record<string, string | null>>({});
  const setFailure = useCallback((id: string, text: string | null) => setFailures((f) => ({ ...f, [id]: text })), []);
  const tappedDayRef = useRef<HomeParams["day"] | null>(null);
  const km = useDistanceIn(week);
  const best = sortDeliveries(week.days[0].deliveries, week.stores, km)[0]; // the first row on screen
  const bestId = best && (best.status.kind === "open" || best.status.kind === "opens") ? best.storeId : null;
  const selected = useMemo(
    () => (picked === undefined ? (bestId ? { id: bestId, date: week.today } : null) : picked),
    [picked, bestId, week.today],
  );
  const value = useMemo(
    () => ({ week, marks, selected, select, onlyIds, setOnlyIds, failures, setFailure, tappedDayRef }),
    [week, marks, selected, onlyIds, failures, setFailure],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
