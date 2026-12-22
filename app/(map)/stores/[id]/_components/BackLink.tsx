"use client";

import Link from "next/link";
import Icon from "@/app/_components/Icon";
import { useHomeParams, useWeek } from "@/app/_components/WeekContext";
import { homeHref } from "@/lib/home-params";

export default function BackLink() {
  const params = useHomeParams();
  const { week } = useWeek();
  return (
    <Link href={homeHref(params, week.today)} className="icon-btn" aria-label="Назад до завозів">
      <Icon name="back" />
    </Link>
  );
}
