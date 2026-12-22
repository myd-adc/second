import type * as Leaflet from "leaflet";

type L = typeof Leaflet;

export const KYIV: [number, number] = [50.4501, 30.5234];
export const MAX_ZOOM = 18;

/**
 * full: an ordinary map. none: a still picture.
 * page: the map sits inside a scrolling page, so on touch screens one finger scrolls the page and two move the map.
 */
export type Gestures = "full" | "page" | "none";

export function createBaseMap(leaflet: L, el: HTMLElement, gestures: Gestures) {
  const live = gestures !== "none";
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const map = leaflet.map(el, {
    zoomControl: false,
    attributionControl: false,
    maxZoom: MAX_ZOOM,
    dragging: live && !(gestures === "page" && touch),
    touchZoom: live,
    doubleClickZoom: live,
    scrollWheelZoom: gestures === "full",
    boxZoom: live,
    keyboard: live,
  });
  const tiles = leaflet
    .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, detectRetina: true })
    .addTo(map);
  return { map, tiles };
}
