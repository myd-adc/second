"use client";

import { useLinkStatus } from "next/link";
import { createPortal } from "react-dom";

/** Inside a link: a bar along the top of the screen while the link's page is on its way. */
export default function LinkPending() {
  const { pending } = useLinkStatus();
  // in <body>, because a panel that is being animated would hold a fixed child inside itself
  return pending ? createPortal(<span className="nav-bar" role="progressbar" aria-label="Відкриваємо сторінку" />, document.body) : null;
}
