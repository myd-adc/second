"use client";

import { useEffect, useState } from "react";
import Icon from "./Icon";

export default function OfflineBanner() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (online) return null;
  return (
    <div role="status" className="offline">
      <Icon name="offline" />
      Немає мережі. Дані можуть бути несвіжі, відмітки зараз не збережуться.
    </div>
  );
}
