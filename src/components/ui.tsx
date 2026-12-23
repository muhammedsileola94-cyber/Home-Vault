import type { LucideIcon } from "lucide-react";
import Link from "next/link";

const TONES = {
  green: "bg-mist text-forest",
  brown: "bg-sand text-warm",
  onGreen: "bg-white/15 text-white",
};

export function IconBadge({ icon: Icon, tone = "green" }: { icon: LucideIcon; tone?: keyof typeof TONES }) {
  return (
    <span className={`grid size-10 shrink-0 place-items-center rounded-full ${TONES[tone]}`}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

export function PageHeader({ title, note, children }: {
  title: string; note?: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3 lg:mb-7">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-deep lg:text-3xl">{title}</h1>
        {note && <p className="mt-1 text-muted">{note}</p>}
      </div>
      {children}
    </header>
  );
}

export function Empty({ icon: Icon, title, children }: {
  icon: LucideIcon; title: string; children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-mist text-forest">
        <Icon className="size-6" aria-hidden />
      </span>
      <p className="mt-4 text-lg font-semibold text-deep">{title}</p>
      {children && <div className="mt-1 max-w-sm text-muted">{children}</div>}
    </div>
  );
}

/** Two or three choices side by side, each a link so the choice is in the address. */
export function Segments({ label, items }: {
  label: string; items: { href: string; label: string; active: boolean }[];
}) {
  return (
    <nav aria-label={label} className="inline-flex rounded-full border border-beige bg-white p-1">
      {items.map((i) => (
        <Link
          key={i.href} href={i.href} scroll={false} aria-current={i.active ? "true" : undefined}
          className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors ${
            i.active ? "bg-deep text-white" : "text-muted hover:text-deep"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export function CategoryChip({ type }: { type: "cash" | "food" }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${
      type === "cash" ? "bg-mist text-forest" : "bg-sand text-[#764c2e]"
    }`}>
      {type === "cash" ? "Cash" : "Food item"}
    </span>
  );
}

export function VoidedChip() {
  return (
    <span className="inline-block rounded-full bg-[#f8e6e1] px-2.5 py-1 text-xs font-semibold text-danger">Voided</span>
  );
}
