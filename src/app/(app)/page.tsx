import { Banknote, NotebookPen, ShoppingBasket } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/client-ui";
import { FoodCollected, SummaryCards, WhoCollected } from "@/components/summary";
import { TransactionList } from "@/components/transaction-list";
import { Empty, PageHeader, Segments } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { dayRange, formatDay, formatMonth, monthRange, thisMonth, today } from "@/lib/dates";
import { getItemTotals, getNames, getSummary, listTransactions } from "@/lib/queries";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const [profile, { period: raw }] = await Promise.all([requireProfile(), searchParams]);
  const period = raw === "today" || raw === "all" ? raw : "month";
  const range = period === "today" ? dayRange(today())
    : period === "month" ? monthRange(thisMonth())
    : { p_from: null, p_to: null };
  const label = period === "today" ? "Today" : period === "month" ? formatMonth(thisMonth()) : "Since the first record";

  const [summary, names, { rows }] = await Promise.all([getSummary(range), getNames(), listTransactions({}, 0, 8)]);
  const items = await getItemTotals(rows);
  const seesFamily = profile.role === "admin" || Object.keys(names).length > 1;

  return (
    <>
      <AutoRefresh />
      <PageHeader
        title={`Hello, ${profile.full_name.split(" ")[0]}`}
        note={<>{formatDay(today())}. {seesFamily ? "All family records." : "Your own records."}</>}
      >
        <Segments label="Period" items={[
          { href: "/?period=today", label: "Today", active: period === "today" },
          { href: "/", label: "This month", active: period === "month" },
          { href: "/?period=all", label: "All time", active: period === "all" },
        ]} />
      </PageHeader>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:gap-4">
        <Link href="/record/cash" className="btn btn-primary min-h-15 rounded-2xl px-1.5 sm:text-lg">
          <Banknote className="hidden size-6 shrink-0 sm:block" aria-hidden /> + Record Cash
        </Link>
        <Link href="/record/food" className="btn btn-brown min-h-15 rounded-2xl px-1.5 sm:text-lg">
          <ShoppingBasket className="hidden size-6 shrink-0 sm:block" aria-hidden /> + Record Food Item
        </Link>
      </div>

      <SummaryCards s={summary} period={label} />

      {seesFamily && (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
          <WhoCollected s={summary} names={names} />
          <FoodCollected s={summary} names={names} />
        </div>
      )}

      <section className="card mt-4 overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-lg font-bold text-deep">Recent activity</h2>
          {rows.length > 0 && <Link href="/transactions" className="btn btn-quiet text-sm">View all transactions</Link>}
        </div>
        {rows.length ? <TransactionList rows={rows} names={names} items={items} /> : (
          <Empty icon={NotebookPen} title="Nothing recorded yet">
            Use the two buttons above when cash or food is taken from the shop.
          </Empty>
        )}
      </section>
    </>
  );
}
