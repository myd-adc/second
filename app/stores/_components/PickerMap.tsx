"use client";

import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import Attribution from "@/app/_components/Attribution";
import { createBaseMap, KYIV } from "@/app/_components/baseMap";
import Icon from "@/app/_components/Icon";

const PLACED_ZOOM = 16;
const PIN_W = 122;
const PIN_H = 56;

type Props = {
  lat: number | null;
  lng: number | null;
  /** A tap sets the pin only while there is none: a stray tap must not move a chosen place. */
  onPlace: (lat: number, lng: number) => void;
  onDrag: (lat: number, lng: number) => void;
  /** The map fills the window behind the form panel. */
  wide: boolean;
};

type Live = { L: typeof Leaflet; map: Leaflet.Map };

export default function PickerMap({ lat, lng, onPlace, onDrag, wide }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<Live | null>(null);
  const handlers = useRef({ onPlace, onDrag, placed: lat !== null });
  useEffect(() => {
    handlers.current = { onPlace, onDrag, placed: lat !== null };
  });

  useEffect(() => {
    let cancelled = false;
    let made: Leaflet.Map | null = null;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current) return;
      const { map } = createBaseMap(L, box.current, wide ? "full" : "page");
      made = map;
      map.setView(KYIV, 11);
      map.on("click", (e) => {
        if (!handlers.current.placed) handlers.current.onPlace(e.latlng.lat, e.latlng.lng);
      });
      setLive({ L, map });
    })();
    return () => {
      cancelled = true;
      made?.remove();
      setLive(null);
    };
  }, [wide]);

  useEffect(() => {
    if (!live || lat === null || lng === null) return;
    const { L, map } = live;
    const el = document.createElement("span");
    el.className = "pin pin-selected";
    const label = document.createElement("span");
    label.className = "pin-label";
    label.textContent = "Магазин тут";
    el.append(label);
    const marker = L.marker([lat, lng], {
      draggable: true,
      keyboard: false,
      icon: L.divIcon({ className: "pin-box pin-drag", html: el, iconSize: [PIN_W, PIN_H], iconAnchor: [PIN_W / 2, PIN_H - 4] }),
    }).addTo(map);
    marker.on("dragend", () => {
      const p = marker.getLatLng();
      handlers.current.onDrag(p.lat, p.lng);
    });
    // a dragged pin is already where the eye is; a found one needs the map to come along
    if (!map.getBounds().contains([lat, lng]) || map.getZoom() < 14) map.setView([lat, lng], PLACED_ZOOM);
    return () => {
      marker.remove();
    };
  }, [live, lat, lng]);

  return (
    <div className="picker-map">
      <div ref={box} className="map-canvas" role="region" aria-label="Карта: місце магазину" data-testid="picker-map" />
      <div className="map-tools">
        <div className="float-stack">
          <button type="button" aria-label="Наблизити" onClick={() => live?.map.zoomIn()}>
            <Icon name="plus" />
          </button>
          <button type="button" aria-label="Віддалити" onClick={() => live?.map.zoomOut()}>
            <Icon name="minus" />
          </button>
        </div>
      </div>
      <Attribution />
    </div>
  );
}
