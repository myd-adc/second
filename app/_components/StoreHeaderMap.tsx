"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import Attribution from "./Attribution";
import { createBaseMap } from "./baseMap";
import { DESKTOP, useMedia } from "./useMedia";

/** The pin tip is drawn this far below the middle, clear of the round buttons; see .header-pin. */
const PIN_BELOW_CENTRE = 20;

/** The still map above a store on the phone; on a wide screen the shared map is already behind the panel. */
export default function StoreHeaderMap({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  const desktop = useMedia(DESKTOP);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (desktop !== false) return;
    let cancelled = false;
    let remove = () => {};
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !box.current) return;
      const { map } = createBaseMap(L, box.current, "none");
      map.setView([lat, lng], 15);
      map.panBy([0, -PIN_BELOW_CENTRE], { animate: false });
      remove = () => map.remove();
    })();
    return () => {
      cancelled = true;
      remove();
    };
  }, [desktop, lat, lng]);

  return (
    <div className="header-map">
      <div ref={box} className="map-canvas" aria-hidden="true" />
      <span className="pin pin-selected header-pin">
        <span className="pin-label">{label}</span>
      </span>
      <Attribution />
    </div>
  );
}
