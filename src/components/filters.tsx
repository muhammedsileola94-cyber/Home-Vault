"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { Filters } from "@/lib/queries";
import type { Names } from "@/lib/types";
import { Spinner } from "./client-ui";

function toQuery(f: Filters) {
  const params = new URLSearchParams();
  for (const key of ["type", "member", "from", "to", "q"] as const) {
    const value = f[key];
    if (value) params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

const TYPES = [["", "All"], ["cash", "Cash"], ["food", "Food items"]] as const;

export function HistoryFilters({ filters, names, today }: { filters: Filters; names: Names; today: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [f, setF] = useState(filters);
  // Follow the address when it changes from outside (Back button, menu link).
  const incoming = toQuery(filters);
  const [seen, setSeen] = useState(incoming);
  const [sent, setSent] = useState(incoming);
  if (incoming !== seen) {
    setSeen(incoming);
    if (incoming !== sent) { setF(filters); setSent(incoming); }
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function change(patch: Partial<Filters>, wait = 0) {
    const next = { ...f, ...patch };
    setF(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const query = toQuery({ ...next, q: next.q?.trim() });
      setSent(query);
      start(() => router.replace(`/transactions${query}`, { scroll: false }));
    }, wait);
  }
  const people = Object.entries(names);
  const small = "mb-1 block text-sm font-semibold text-bark";

  return (
    <div className="card mb-4 space-y-4 p-4 sm:p-5">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-4 size-5 text-muted" aria-hidden />
        <input type="search" aria-label="Search records" placeholder="Search item, name or ID" value={f.q ?? ""} maxLength={80}
          onChange={(e) => change({ q: e.target.value || undefined }, 400)} className="field pl-12 pr-12" />
        {pending && <span className="absolute right-4 top-4 text-forest"><Spinner /></span>}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:flex lg:items-end">
        <div role="group" aria-label="Category" className="col-span-2 grid grid-cols-3 rounded-full bg-cream p-1 lg:flex">
          {TYPES.map(([value, label]) => (
            <button key={label} type="button" aria-pressed={(f.type ?? "") === value} onClick={() => change({ type: value || undefined })}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold ${(f.type ?? "") === value ? "bg-deep text-white" : "text-muted hover:text-deep"}`}>
              {label}
            </button>
          ))}
        </div>
        {people.length > 1 && (
          <label className="col-span-2 lg:ml-auto lg:w-52">
            <span className={small}>Family member</span>
            <select value={f.member ?? ""} onChange={(e) => change({ member: e.target.value || undefined })} className="field">
              <option value="">Everyone</option>
              {people.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
        )}
        <label className={`min-w-0 lg:w-42 ${people.length > 1 ? "" : "lg:ml-auto"}`}>
          <span className={small}>From</span>
          <input type="date" max={f.to ?? today} value={f.from ?? ""} onChange={(e) => change({ from: e.target.value || undefined })} className="field px-3" />
        </label>
        <label className="min-w-0 lg:w-42">
          <span className={small}>To</span>
          <input type="date" min={f.from} max={today} value={f.to ?? ""} onChange={(e) => change({ to: e.target.value || undefined })} className="field px-3" />
        </label>
      </div>
      {Object.values(f).some(Boolean) && (
        <button type="button" className="min-h-10 font-semibold text-forest underline-offset-4 hover:underline"
          onClick={() => change({ type: undefined, member: undefined, from: undefined, to: undefined, q: undefined })}>
          Clear filters
        </button>
      )}
    </div>
  );
}
