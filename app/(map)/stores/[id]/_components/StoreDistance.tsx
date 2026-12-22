"use client";

import { useDistance } from "@/app/_components/WeekContext";
import { formatDistance } from "@/lib/geo";

export default function StoreDistance({ id }: { id: string }) {
  const km = useDistance()(id);
  return km === null ? null : <>, {formatDistance(km)} від тебе</>;
}
