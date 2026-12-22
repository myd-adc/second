import { Suspense } from "react";
import GeoProvider from "../_components/GeoProvider";
import MapShell from "../_components/MapShell";
import RefreshOnReturn from "../_components/RefreshOnReturn";
import Screen from "../_components/Screen";
import WeekProvider from "../_components/WeekContext";
import { fetchMyTodayMarks } from "@/lib/db/events";
import { listStores } from "@/lib/db/stores";
import { buildWeek } from "@/lib/schedule/week";

export const dynamic = "force-dynamic";

/** The home screen and the store page share this layout, so the map survives going back and forth. */
export default function MapLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="splash" role="status">
          <span className="spinner" />
          Завантажуємо магазини…
        </main>
      }
    >
      <WithWeek>{children}</WithWeek>
    </Suspense>
  );
}

async function WithWeek({ children }: { children: React.ReactNode }) {
  const [stores, marks] = await Promise.all([listStores(), fetchMyTodayMarks()]);
  const week = buildWeek(stores, new Date());
  return (
    <GeoProvider>
      <WeekProvider week={week} marks={marks}>
        <MapShell />
        <Screen>{children}</Screen>
        <RefreshOnReturn today={week.today} />
      </WeekProvider>
    </GeoProvider>
  );
}
