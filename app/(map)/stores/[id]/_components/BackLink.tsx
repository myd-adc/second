"use client";

import Link from "next/link";
import Icon from "@/app/_components/Icon";
import { useHomeParams, useLeaveStore, useWeek } from "@/app/_components/WeekContext";
import { homeHref } from "@/lib/home-params";

export default function BackLink() {
  const params = useHomeParams();
  const { week } = useWeek();
  const leave = useLeaveStore();
  const href = homeHref(params, week.today);
  return (
    <Link
      href={href}
      prefetch
      className="icon-btn"
      aria-label="Назад до завозів"
      onNavigate={(e) => {
        e.preventDefault();
        leave(href);
      }}
    >
      <Icon name="back" />
    </Link>
  );
}
