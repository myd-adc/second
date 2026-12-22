"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { todayInKyiv } from "@/lib/schedule/today";
import type { ISODate } from "@/lib/schedule/types";

const STALE_MS = 5 * 60_000;

/** A tab that comes back later must not keep saying «до 20:00» or show yesterday as today. */
export default function RefreshOnReturn({ today }: { today: ISODate }) {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const check = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      if (Date.now() - last < STALE_MS && todayInKyiv(new Date()) === today) return;
      last = Date.now();
      router.refresh();
    };
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", check);
      clearInterval(timer);
    };
  }, [router, today]);
  return null;
}
