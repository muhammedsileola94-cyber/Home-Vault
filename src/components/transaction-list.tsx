import { Banknote, ShoppingBasket } from "lucide-react";
import Link from "next/link";
import { dayLabel, dayOf, formatTime } from "@/lib/dates";
import { naira, priceLine, titleOf, valueOf } from "@/lib/format";
import type { ItemTotals, Names, Transaction } from "@/lib/types";
import { CategoryChip, IconBadge, VoidedChip } from "./ui";

const COLUMNS = "lg:grid lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_6.5rem_minmax(0,1fr)_5.5rem] lg:items-center lg:gap-4";

/** Bank-statement style: a heading for each day, then one row per record. */
export function TransactionList({ rows, names, items }: { rows: Transaction[]; names: Names; items: ItemTotals }) {
  const days: { day: string; rows: Transaction[] }[] = [];
  for (const row of rows) {
    const day = dayOf(row.created_at);
    if (days.at(-1)?.day !== day) days.push({ day, rows: [] });
    days.at(-1)!.rows.push(row);
  }
  return (
    <div>
      <div aria-hidden className={`hidden border-b border-beige px-5 py-3 text-sm font-semibold text-muted ${COLUMNS}`}>
        <span>Description</span><span>Family member</span><span>Category</span>
        <span className="text-right">Amount or quantity</span><span className="text-right">Time</span>
      </div>
      {days.map(({ day, rows }) => (
        <section key={day}>
          <h3 className="bg-cream/70 px-4 py-2 text-sm font-semibold text-bark sm:px-5">{dayLabel(day)}</h3>
          <ul className="divide-y divide-beige">
            {rows.map((t) => <Row key={t.id} t={t} name={names[t.user_id] ?? "Family member"} spent={items[t.id]?.total} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Row({ t, name, spent }: { t: Transaction; name: string; spent?: number }) {
  const cash = t.transaction_type === "cash";
  const voided = t.status === "voided";
  return (
    <li>
      <Link href={`/transactions/${t.id}`}
        className={`flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-cream/60 sm:px-5 ${COLUMNS}`}>
        <span className="flex min-w-0 flex-1 items-center gap-3">
          <IconBadge icon={cash ? Banknote : ShoppingBasket} tone={cash ? "green" : "brown"} />
          <span className="min-w-0">
            <span className={`block truncate font-semibold ${voided ? "text-muted line-through" : ""}`}>{titleOf(t)}</span>
            <span className="block truncate text-sm text-muted lg:hidden">{name}, {formatTime(t.created_at)}</span>
            <span className="num hidden text-sm text-muted lg:block">{t.reference}</span>
            {!cash && !voided && <span className={`num block truncate text-sm ${t.payment_id ? "text-forest" : "text-warm"}`}>{priceLine(t)}</span>}
            {spent !== undefined && !voided && <span className="num block truncate text-sm text-warm">{naira(spent)} in items listed</span>}
          </span>
        </span>
        <span className="hidden truncate lg:block">{name}</span>
        <span className="hidden lg:block">{voided ? <VoidedChip /> : <CategoryChip type={t.transaction_type} />}</span>
        <span className="shrink-0 text-right lg:min-w-0">
          <span className={`num block font-bold ${voided ? "text-muted line-through" : cash ? "text-forest" : "text-bark"}`}>{valueOf(t)}</span>
          <span className="mt-1 block lg:hidden">{voided ? <VoidedChip /> : <CategoryChip type={t.transaction_type} />}</span>
        </span>
        <span className="num hidden text-right text-sm text-muted lg:block">{formatTime(t.created_at)}</span>
      </Link>
    </li>
  );
}
