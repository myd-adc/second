"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Slides its content open and shut. The content exists only while it is open or still closing. */
export default function Fold({ open, children }: { open: boolean; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);

  useLayoutEffect(() => {
    if (open || !mounted) return;
    let reopened = false;
    // Unlike transitionend, this also settles when the transition is cut short, hidden or never starts.
    Promise.allSettled((box.current?.getAnimations() ?? []).map((a) => a.finished)).then(() => {
      if (!reopened) setMounted(false);
    });
    return () => {
      reopened = true;
    };
  }, [open, mounted]);

  return (
    <div ref={box} className={open ? "fold fold-open" : "fold"} inert={!open}>
      <div>{(open || mounted) && children}</div>
    </div>
  );
}
