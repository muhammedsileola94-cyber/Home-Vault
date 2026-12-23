import { Banknote, ReceiptText, ShoppingBasket, Sigma } from "lucide-react";
import { count, naira, quantity } from "@/lib/format";
import type { Summary } from "@/lib/queries";
import type { FoodTotal, Names } from "@/lib/types";
import { Empty, IconBadge } from "./ui";

export function SummaryCards({ s, period }: { s: Summary; period: string }) {
  const cards = [
    { label: "Cash transactions", value: s.cashCount, icon: ReceiptText, tone: "green" as const },
    { label: "Food item transactions", value: s.foodCount, icon: ShoppingBasket, tone: "brown" as const },
    { label: "Total transactions", value: s.total, icon: Sigma, tone: "green" as const },
  ];
  return (
    <div className="grid grid-cols-3 gap-3 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-4">
      <div className="col-span-3 rounded-[1.25rem] bg-forest p-5 text-white shadow-(--shadow-card) lg:col-span-1">
        <div className="flex items-center gap-3">
          <IconBadge icon={Banknote} tone="onGreen" />
          <p className="font-medium text-white/90">Total cash collected<span className="block text-sm text-[#c9d6bf]">{period}</span></p>
        </div>
        <p className="num mt-4 text-4xl font-bold tracking-tight wrap-anywhere xl:text-[2.6rem]">
          <span className="double-rule inline-block leading-tight">{naira(s.cashTotal)}</span>
        </p>
      </div>
      {cards.map((c) => (
        <div key={c.label} className="card flex flex-col p-3.5 sm:p-5">
          <IconBadge icon={c.icon} tone={c.tone} />
          <p className="num mt-3 text-2xl font-bold text-deep lg:mt-auto lg:text-3xl">{count(c.value)}</p>
          <p className="mt-0.5 text-sm leading-snug text-muted">{c.label}</p>
        </div>
      ))}
    </div>
  );
}

function groupFood(food: FoodTotal[]) {
  const groups = new Map<string, { item: string; unit: string; total: number; people: FoodTotal[] }>();
  for (const f of food) {
    const key = `${f.item_name.toLowerCase()}|${f.unit.toLowerCase()}`;
    const g = groups.get(key) ?? { item: f.item_name, unit: f.unit, total: 0, people: [] };
    g.total += Number(f.quantity);
    g.people.push(f);
    groups.set(key, g);
  }
  return [...groups.values()];
}

export function WhoCollected({ s, names }: { s: Summary; names: Names }) {
  return (
    <section className="card overflow-hidden">
      <h2 className="px-5 pb-3 pt-5 text-lg font-bold text-deep">Who collected cash</h2>
      {s.cashCount === 0 ? (
        <Empty icon={Banknote} title="No cash collected" />
      ) : (
        <ul className="divide-y divide-beige border-t border-beige">
          {s.members.filter((m) => Number(m.cash_count) > 0).map((m) => (
            <li key={m.user_id} className="px-5 py-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate font-semibold">{names[m.user_id] ?? "Family member"}</span>
                <span className="num font-bold text-forest">{naira(m.cash_total)}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-mist" aria-hidden>
                <div className="h-full rounded-full bg-forest" style={{ width: `${(Number(m.cash_total) / s.cashTotal) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-sm text-muted">
                {count(m.cash_count)} {Number(m.cash_count) === 1 ? "time" : "times"}
                {Number(m.items_total) > 0 ? `, ${naira(m.items_total)} in items listed` : ", no items listed"}
              </p>
            </li>
          ))}
          <li className="flex items-baseline justify-between gap-3 bg-cream/60 px-5 py-3.5 font-bold text-deep">
            Total <span className="num double-rule">{naira(s.cashTotal)}</span>
          </li>
        </ul>
      )}
    </section>
  );
}

export function FoodCollected({ s, names }: { s: Summary; names: Names }) {
  return (
    <section className="card overflow-hidden">
      <h2 className="px-5 pb-3 pt-5 text-lg font-bold text-deep">Food items collected</h2>
      {s.foodCount === 0 ? (
        <Empty icon={ShoppingBasket} title="No food items collected" />
      ) : (
        <ul className="max-h-120 divide-y divide-beige overflow-y-auto border-t border-beige">
          {groupFood(s.food).map((g) => (
            <li key={`${g.item}|${g.unit}`} className="px-5 py-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 font-semibold wrap-anywhere">{g.item}</span>
                <span className="num shrink-0 font-bold text-bark">{quantity(g.total, g.unit)}</span>
              </div>
              <p className="mt-0.5 text-sm text-muted">
                {g.people.length === 1
                  ? names[g.people[0].user_id]
                  : g.people.map((p) => `${names[p.user_id]} ${count(p.quantity)}`).join(", ")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
