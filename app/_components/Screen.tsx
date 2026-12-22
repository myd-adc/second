"use client";

import Home from "./Home";
import { useStoreId, useWeek } from "./WeekContext";

/** Home lives here and not in its page: all its data is in the browser already, so it need not wait for the server. */
export default function Screen({ children }: { children: React.ReactNode }) {
  const { leaving } = useWeek();
  const storeId = useStoreId();
  return (
    <>
      {!storeId && <Home />}
      {!leaving && children}
    </>
  );
}
