import { formatCoordinates, roundCoordinate } from "./coordinates";
import { addDays } from "./schedule/dates";
import type { ISODate } from "./schedule/types";

export type HomeParams = { day: ISODate | "all"; view: "list" | "map" };

type Raw = { day?: string | string[]; view?: string | string[] };

/** Untrusted ?day=&view=: anything that is not «all» or one of the seven shown days means today. */
export function parseHomeParams(raw: Raw, today: ISODate): HomeParams {
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const day = raw.day === "all" || (typeof raw.day === "string" && week.includes(raw.day)) ? raw.day : today;
  return { day, view: raw.view === "map" ? "map" : "list" };
}

function withParams(path: string, p: HomeParams, today: ISODate): string {
  const q = new URLSearchParams();
  if (p.day !== today) q.set("day", p.day);
  if (p.view !== "list") q.set("view", p.view);
  const s = q.toString();
  return s ? `${path}?${s}` : path;
}

export function homeHref(p: HomeParams, today: ISODate): string {
  return withParams("/", p, today);
}

/** The store page carries the params along so that «back» returns to the same day and view. */
export function storeHref(id: string, p: HomeParams, today: ISODate): string {
  return withParams(`/stores/${id}`, p, today);
}

/** The form for a new store with its pin already at this place. */
export function newStoreHref(lat: number, lng: number): string {
  return `/stores/new?${new URLSearchParams({ at: formatCoordinates(roundCoordinate(lat), roundCoordinate(lng)) })}`;
}
