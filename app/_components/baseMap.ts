import type * as Leaflet from "leaflet";

type L = typeof Leaflet;

type View = { center: [number, number]; zoom: number };
/** Where a map opens when nothing else says where: Lviv. */
export const START: View = { center: [49.8397, 24.0297], zoom: 12 };
/** Where the stores map was last left: the form's map opens on the same place. */
export const lastView: { current: View | null } = { current: null };
export const MAX_ZOOM = 20;
/** OpenStreetMap has no pictures past this level: closer than that, its last ones are enlarged. */
const LAST_TILES = 19;

/**
 * full: an ordinary map. none: a still picture.
 * page: the map sits inside a scrolling page, so on touch screens one finger scrolls the page and two move the map.
 */
export type Gestures = "full" | "page" | "none";

/** The blue «I am here» dot; returns what takes it away. */
export function addMe(leaflet: L, map: Leaflet.Map, at: { lat: number; lng: number }): () => void {
  const dot = document.createElement("span");
  dot.className = "pin-me";
  const me = leaflet
    .marker([at.lat, at.lng], {
      icon: leaflet.divIcon({ className: "pin-box", html: dot, iconSize: [44, 44], iconAnchor: [22, 22] }),
      interactive: false,
      keyboard: false,
      zIndexOffset: -500,
    })
    .addTo(map);
  return () => {
    me.remove();
  };
}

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
    .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      // detectRetina takes one level off maxZoom and asks for pictures one level deeper, so both are corrected here
      maxZoom: MAX_ZOOM + 1,
      maxNativeZoom: leaflet.Browser.retina ? LAST_TILES - 1 : LAST_TILES,
      detectRetina: true,
    })
    .addTo(map);
  return { map, tiles };
}
