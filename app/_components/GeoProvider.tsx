"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { LatLng } from "@/lib/geo";

type GeoStatus = "idle" | "loading" | "granted" | "denied";
type GeoValue = {
  position: LatLng | null;
  status: GeoStatus;
  /**
   * Asks the browser; the callback gets the position, or null when there is none.
   * precise: by satellite and not a remembered one, for putting a store where I stand.
   */
  request: (done?: (p: LatLng | null) => void, precise?: boolean) => void;
};

const GeoContext = createContext<GeoValue>({ position: null, status: "idle", request: () => {} });

export function useGeo(): GeoValue {
  return useContext(GeoContext);
}

export default function GeoProvider({ children }: { children: React.ReactNode }) {
  const [position, setPosition] = useState<LatLng | null>(null);
  const [status, setStatus] = useState<GeoStatus>("idle");

  const request = useCallback((done?: (p: LatLng | null) => void, precise = false) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("denied");
      done?.(null);
      return;
    }
    setStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const at = { lat: p.coords.latitude, lng: p.coords.longitude };
        setPosition(at);
        setStatus("granted");
        done?.(at);
      },
      () => {
        setStatus("denied");
        done?.(null);
      },
      precise ? { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 } : { maximumAge: 5 * 60_000, timeout: 10_000 },
    );
  }, []);

  // Never prompt on load: only fetch silently if permission was already granted.
  useEffect(() => {
    let cancelled = false;
    try {
      navigator.permissions
        ?.query({ name: "geolocation" })
        .then((r) => {
          if (!cancelled && r.state === "granted") request();
        })
        .catch(() => {});
    } catch {
      // permissions API unavailable: stay idle
    }
    return () => {
      cancelled = true;
    };
  }, [request]);

  const value = useMemo(() => ({ position, status, request }), [position, status, request]);
  return <GeoContext.Provider value={value}>{children}</GeoContext.Provider>;
}
