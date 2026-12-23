"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { LatLng } from "@/lib/geo";
import { groupPins, type Box } from "@/lib/map/group";
import { createBaseMap, lastView, MAX_ZOOM, START } from "./baseMap";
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
  onHold: (lat: number, lng: number) => void;
  ref?: Ref<MapHandle>;
};

type Live = { L: typeof Leaflet; map: Leaflet.Map; tiles: Leaflet.TileLayer };
/** How a pin looks and what it does; `anchorY` is where its tip is. */
type Look = { at: [number, number]; className: string; text?: string; w: number; h: number; anchorY: number; label: string; z: number; act: () => void };
type Drawn = { marker: Leaflet.Marker; look: Look; pops: boolean };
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

/** Text goes in through textContent, so a store name can never inject markup. */
function paint(el: HTMLElement, className: string, text?: string) {
  el.className = className;
  if (text === undefined) return el.replaceChildren();
  let label = el.firstElementChild;
  if (!label) {
    label = document.createElement("span");
    label.className = "pin-label";
    el.append(label);
  }
  label.textContent = text;
}

function addPin({ L, map }: Live, key: string, look: Look, pops: boolean): Drawn {
  const el = document.createElement("span");
  const marker = L.marker(look.at, {
    icon: L.divIcon({ className: "pin-box", html: el, iconSize: [look.w, look.h], iconAnchor: [look.w / 2, look.anchorY] }),
    zIndexOffset: look.z,
    riseOnHover: true,
  }).addTo(map);
  const pin: Drawn = { marker, look, pops };
  paint(el, pops ? `${look.className} pin-in` : look.className, look.text);
  marker.on("click", () => pin.look.act());
  const node = marker.getElement()!;
  node.setAttribute("aria-label", look.label);
  node.dataset.pin = key;
  node.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    pin.look.act();
  });
  return pin;
}

/** Changes the pin in place: a new element would blink and lose the keyboard focus. */
function updatePin(pin: Drawn, look: Look) {
  const { marker, look: old } = pin;
  const node = marker.getElement()!;
  pin.look = look;
  if (look.className !== old.className || look.text !== old.text) {
    paint(node.firstElementChild as HTMLElement, pin.pops ? `${look.className} pin-in` : look.className, look.text);
  }
  if (look.label !== old.label) node.setAttribute("aria-label", look.label);
  if (look.w !== old.w || look.h !== old.h || look.anchorY !== old.anchorY) {
    // setIcon() would take the pin out of the page and back; Leaflet reads the options again when it pans to a focused pin
    Object.assign(marker.options.icon!.options, { iconSize: [look.w, look.h], iconAnchor: [look.w / 2, look.anchorY] });
    Object.assign(node.style, { width: `${look.w}px`, height: `${look.h}px`, marginLeft: `${-look.w / 2}px`, marginTop: `${-look.anchorY}px` });
  }
  if (look.at[0] !== old.at[0] || look.at[1] !== old.at[1]) marker.setLatLng(look.at);
  if (look.z !== old.z) marker.setZIndexOffset(look.z);
}

/** Leaflet animates on its own unless told not to. */
const motion = () => (reducedMotion() ? { animate: false } : {});

function toPin(item: MapItem, at: Leaflet.Point, wide: boolean): Pin {
  const text = item.selected && wide ? `${item.name}, ${item.label}` : item.label!;
  const w = Math.min(280, Math.ceil(textWidth(text, item.selected ? 15 : 13)) + 28);
  const h = item.selected ? SELECTED_H : PILL_H;
  return { id: item.id, x: at.x - w / 2, y: at.y - h + 4, w, h, item, text };
}

export default function StoresMap({ items, position, insets, memory, onPick, onInseparable, onTiles, onHold, ref }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [zoom, setZoom] = useState(0);
  const drawn = useRef(new Map<string, Drawn>());
  const handlers = useRef({ onPick, onInseparable, onTiles, onHold });
  useEffect(() => {
    handlers.current = { onPick, onInseparable, onTiles, onHold };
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
        lastView.current = memory.current;
      });
      // a right click, or a finger held on the map
      map.on("contextmenu", (e) => handlers.current.onHold(e.latlng.lat, e.latlng.lng));
      if (memory.current) map.setView(memory.current.center, memory.current.zoom, { animate: false });
      made = { L, map, tiles };
      setLive(made);
    })();
    return () => {
      cancelled = true;
      made?.map.remove();
      drawn.current = new Map();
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
      if (!memory.current) map.setView(START.center, START.zoom, { animate: false });
      return;
    }
    if (memory.current && points.some((p) => map.getBounds().contains(p))) return;
    map.fitBounds(L.latLngBounds(points), { ...padding(), maxZoom: 14, animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, shownKey]);

  useEffect(() => {
    if (!live || !selected || !memory.current) return;
    live.map.panInside([selected.lat, selected.lng], { ...padding(), ...motion() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, selected?.id]);

  useEffect(() => {
    if (!live || !memory.current) return;
    const { L, map } = live;
    const wide = insets.left > 100;
    const pins = drawn.current;
    const first = pins.size === 0;
    const gone = new Set(pins.keys());

    const draw = (key: string, look: Look) => {
      gone.delete(key);
      const pin = pins.get(key);
      if (pin) updatePin(pin, look);
      else pins.set(key, addPin(live, key, look, !first));
    };

    for (const i of items) {
      if (i.label !== null) continue;
      draw(i.id, {
        at: [i.lat, i.lng],
        className: "pin-dot",
        w: 28,
        h: 28,
        anchorY: 14,
        label: `${i.name}, цього дня завозу немає`,
        z: -1000,
        act: () => handlers.current.onPick(i.id),
      });
    }

    const place = (list: MapItem[], z: number) => list.map((i) => toPin(i, map.project([i.lat, i.lng], z), wide));
    for (const group of groupPins(place(items.filter((i) => i.label !== null), map.getZoom()))) {
      if (group.length === 1) {
        const p = group[0];
        const tone = p.item.selected ? " pin-selected" : p.item.quiet ? " pin-quiet" : "";
        draw(p.id, {
          at: [p.item.lat, p.item.lng],
          className: `pin${tone}`,
          text: p.text,
          w: p.w,
          h: p.h,
          anchorY: p.h - 4,
          label: `${p.item.name}, ${p.item.label}`,
          z: p.item.selected ? 1000 : 0,
          act: () => handlers.current.onPick(p.id),
        });
        continue;
      }
      const members = group.map((p) => p.item);
      const bounds = L.latLngBounds(members.map((i) => [i.lat, i.lng] as [number, number]));
      const c = bounds.getCenter();
      const names = members.map((i) => i.name).join(", ");
      draw(members.map((i) => i.id).join(), {
        at: [c.lat, c.lng],
        className: members.some((i) => i.selected) ? "pin-group pin-selected" : "pin-group",
        text: String(members.length),
        w: 48,
        h: 48,
        anchorY: 24,
        label: `Магазини поруч: ${names}. Наблизити`,
        z: 500,
        act: () => {
          if (groupPins(place(members, MAX_ZOOM)).length === 1) return handlers.current.onInseparable(members.map((i) => i.id));
          let z = map.getZoom() + 1;
          while (z < MAX_ZOOM && groupPins(place(members, z)).length === 1) z++;
          map.setView(c, z, motion());
        },
      });
    }

    for (const key of gone) {
      pins.get(key)?.marker.remove();
      pins.delete(key);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, items, zoom, insets.left]);

  useEffect(() => {
    if (!live || !position) return;
    const { L, map } = live;
    const dot = document.createElement("span");
    dot.className = "pin-me";
    const me = L.marker([position.lat, position.lng], {
      icon: L.divIcon({ className: "pin-box", html: dot, iconSize: [44, 44], iconAnchor: [22, 22] }),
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
