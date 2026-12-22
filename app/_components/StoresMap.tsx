"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { LatLng } from "@/lib/geo";
import { groupPins, type Box } from "@/lib/map/group";
import { createBaseMap, KYIV, MAX_ZOOM } from "./baseMap";
import { reducedMotion } from "./useMedia";

export type MapItem = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** null: a small dot, the store has no delivery on the shown day. */
  label: string | null;
  quiet: boolean;
  selected: boolean;
};

export type MapHandle = { zoomBy: (n: number) => void; flyTo: (p: LatLng) => void; retryTiles: () => void };
export type Insets = { left: number; top: number; right: number; bottom: number };
/** Where the map was left, so that switching to the list and back does not lose the place. */
export type MapMemory = { current: { center: [number, number]; zoom: number } | null };

type Props = {
  items: MapItem[];
  position: LatLng | null;
  insets: Insets;
  memory: MapMemory;
  onPick: (id: string) => void;
  onInseparable: (ids: string[]) => void;
  onTiles: (ok: boolean) => void;
  ref?: Ref<MapHandle>;
};

type Live = { L: typeof Leaflet; map: Leaflet.Map; tiles: Leaflet.TileLayer; pins: Leaflet.LayerGroup };
type Pin = Box & { item: MapItem; text: string };

const PILL_H = 47;
const SELECTED_H = 56;
let ruler: CanvasRenderingContext2D | null = null;

function textWidth(text: string, px: number): number {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return text.length * px * 0.6;
  ruler.font = `500 ${px}px ${getComputedStyle(document.body).fontFamily}`;
  return ruler.measureText(text).width;
}

/** Built from DOM nodes with textContent, so a store name can never inject markup. */
function pinElement(className: string, text?: string): HTMLElement {
  const el = document.createElement("span");
  el.className = className;
  if (text !== undefined) {
    const label = document.createElement("span");
    label.className = "pin-label";
    label.textContent = text;
    el.append(label);
  }
  return el;
}

function toPin(item: MapItem, at: Leaflet.Point, wide: boolean): Pin {
  const text = item.selected && wide ? `${item.name}, ${item.label}` : item.label!;
  const w = Math.min(280, Math.ceil(textWidth(text, item.selected ? 15 : 13)) + 28);
  const h = item.selected ? SELECTED_H : PILL_H;
  return { id: item.id, x: at.x - w / 2, y: at.y - h + 4, w, h, item, text };
}

export default function StoresMap({ items, position, insets, memory, onPick, onInseparable, onTiles, ref }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [zoom, setZoom] = useState(0);
  const drawn = useRef(new Set<string>());
  const handlers = useRef({ onPick, onInseparable, onTiles });
  useEffect(() => {
    handlers.current = { onPick, onInseparable, onTiles };
  });

  useEffect(() => {
    let cancelled = false;
    let made: Live | null = null;
    (async () => {
      const L = (await import("leaflet")).default;
      await document.fonts?.ready; // pin widths are measured with the real font
      if (cancelled || !box.current) return;
      const { map, tiles } = createBaseMap(L, box.current, "full");
      let loaded = false;
      tiles.on("tileload", () => {
        if (!loaded) handlers.current.onTiles(true);
        loaded = true;
      });
      tiles.on("tileerror", () => {
        if (!loaded) handlers.current.onTiles(false);
      });
      map.on("zoomend", () => setZoom(map.getZoom()));
      map.on("moveend", () => {
        const c = map.getCenter();
        memory.current = { center: [c.lat, c.lng], zoom: map.getZoom() };
      });
      if (memory.current) map.setView(memory.current.center, memory.current.zoom, { animate: false });
      made = { L, map, tiles, pins: L.layerGroup().addTo(map) };
      setLive(made);
    })();
    return () => {
      cancelled = true;
      made?.map.remove();
      drawn.current = new Set();
      setLive(null);
    };
  }, [memory]);

  const padding = () => ({
    paddingTopLeft: [insets.left, insets.top] as [number, number],
    paddingBottomRight: [insets.right, insets.bottom] as [number, number],
  });

  // Bring the day's stores into view: at first, and later only when they are all outside.
  const shown = items.filter((i) => i.label !== null);
  const shownKey = shown.map((i) => i.id).sort().join();
  const selected = items.find((i) => i.selected);
  useEffect(() => {
    if (!live) return;
    const { L, map } = live;
    const points = (shown.length > 0 ? shown : items).map((i) => [i.lat, i.lng] as [number, number]);
    if (points.length === 0) {
      if (!memory.current) map.setView(KYIV, 11, { animate: false });
      return;
    }
    if (memory.current && points.some((p) => map.getBounds().contains(p))) return;
    map.fitBounds(L.latLngBounds(points), { ...padding(), maxZoom: 14, animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, shownKey]);

  useEffect(() => {
    if (!live || !selected || !memory.current) return;
    live.map.panInside([selected.lat, selected.lng], padding());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, selected?.id]);

  useEffect(() => {
    if (!live || !memory.current) return;
    const { L, map, pins } = live;
    const wide = insets.left > 100;
    // pins are rebuilt on every change: give the keyboard its place back
    const focused = document.activeElement?.closest<HTMLElement>(".pin-box")?.dataset.pin;
    pins.clearLayers();
    // ...and for the same reason only pins that look new may animate, or all of them would blink on every tap
    const before = drawn.current;
    drawn.current = new Set();

    const add = (key: string, at: [number, number], el: HTMLElement, w: number, h: number, anchorY: number, label: string, z: number, act: () => void) => {
      const look = `${key} ${el.className}`;
      drawn.current.add(look);
      if (!before.has(look)) el.classList.add("pin-in");
      const marker = L.marker(at, {
        icon: L.divIcon({ className: "pin-box", html: el, iconSize: [w, h], iconAnchor: [w / 2, anchorY] }),
        zIndexOffset: z,
        riseOnHover: true,
      });
      marker.on("click", act).addTo(pins);
      const node = marker.getElement();
      if (!node) return;
      node.setAttribute("aria-label", label);
      node.dataset.pin = key;
      node.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        act();
      });
      if (key === focused) node.focus({ preventScroll: true });
    };

    for (const i of items) {
      if (i.label !== null) continue;
      add(i.id, [i.lat, i.lng], pinElement("pin-dot"), 28, 28, 14, `${i.name}, цього дня завозу немає`, -1000, () => handlers.current.onPick(i.id));
    }

    const place = (list: MapItem[], z: number) => list.map((i) => toPin(i, map.project([i.lat, i.lng], z), wide));
    for (const group of groupPins(place(items.filter((i) => i.label !== null), map.getZoom()))) {
      if (group.length === 1) {
        const p = group[0];
        const tone = p.item.selected ? " pin-selected" : p.item.quiet ? " pin-quiet" : "";
        add(p.id, [p.item.lat, p.item.lng], pinElement(`pin${tone}`, p.text), p.w, p.h, p.h - 4, `${p.item.name}, ${p.item.label}`, p.item.selected ? 1000 : 0, () =>
          handlers.current.onPick(p.id),
        );
        continue;
      }
      const members = group.map((p) => p.item);
      const bounds = L.latLngBounds(members.map((i) => [i.lat, i.lng] as [number, number]));
      const c = bounds.getCenter();
      const names = members.map((i) => i.name).join(", ");
      add(members.map((i) => i.id).join(), [c.lat, c.lng], pinElement(`pin-group${members.some((i) => i.selected) ? " pin-selected" : ""}`, String(members.length)), 48, 48, 24, `Магазини поруч: ${names}. Наблизити`, 500, () => {
        if (groupPins(place(members, MAX_ZOOM)).length === 1) return handlers.current.onInseparable(members.map((i) => i.id));
        let z = map.getZoom() + 1;
        while (z < MAX_ZOOM && groupPins(place(members, z)).length === 1) z++;
        map.setView(c, z);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, items, zoom, insets.left]);

  useEffect(() => {
    if (!live || !position) return;
    const { L, map } = live;
    const me = L.marker([position.lat, position.lng], {
      icon: L.divIcon({ className: "pin-box", html: pinElement("pin-me"), iconSize: [44, 44], iconAnchor: [22, 22] }),
      interactive: false,
      keyboard: false,
      zIndexOffset: -500,
    }).addTo(map);
    return () => {
      me.remove();
    };
  }, [live, position]);

  useImperativeHandle(
    ref,
    () => ({
      zoomBy: (n) => live?.map.setZoom(live.map.getZoom() + n),
      flyTo: (p) => {
        if (!live) return;
        const z = Math.max(live.map.getZoom(), 14);
        if (reducedMotion()) live.map.setView([p.lat, p.lng], z, { animate: false });
        else live.map.flyTo([p.lat, p.lng], z, { duration: 0.9 });
      },
      retryTiles: () => live?.tiles.redraw(),
    }),
    [live],
  );

  return <div ref={box} className="map-canvas" role="region" aria-label="Карта магазинів" data-testid="stores-map" />;
}
