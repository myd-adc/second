"use client";

import { useLinkStatus } from "next/link";
import Icon, { type IconName } from "./Icon";
import LinkPending from "./LinkPending";

/** An icon inside a link that pulses while the link's page is on its way. */
export default function LinkIcon({ name }: { name: IconName }) {
  const { pending } = useLinkStatus();
  return (
    <span className={pending ? "link-pending" : undefined}>
      <Icon name={name} />
      <LinkPending />
    </span>
  );
}
