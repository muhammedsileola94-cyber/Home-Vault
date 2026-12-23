"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** Previous and next arrows around a date (or month) picker. */
export function DateJump({ kind, value, max, previous, next, label }: {
  kind: "date" | "month"; value: string; max: string; previous: string; next: string | null; label: string;
}) {
  const router = useRouter();
  const arrow = "grid size-13 shrink-0 place-items-center rounded-xl border border-beige bg-white text-deep hover:bg-cream";
  const href = (v: string) => (kind === "date" ? `/reports?date=${v}` : `/reports?view=monthly&month=${v}`);
  return (
    <div className="flex items-center gap-2">
      <Link href={href(previous)} className={arrow} aria-label={kind === "date" ? "Previous day" : "Previous month"}><ChevronLeft className="size-5" /></Link>
      <input key={value} type={kind} defaultValue={value} max={max} min={kind === "date" ? "2020-01-01" : "2020-01"} aria-label={label}
        onChange={(e) => { if (e.target.validity.valid && e.target.value) router.push(href(e.target.value)); }}
        className="field w-44 px-3" />
      {next ? <Link href={href(next)} className={arrow} aria-label={kind === "date" ? "Next day" : "Next month"}><ChevronRight className="size-5" /></Link>
        : <span className={`${arrow} pointer-events-none opacity-40`} aria-hidden><ChevronRight className="size-5" /></span>}
    </div>
  );
}
