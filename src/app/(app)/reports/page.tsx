import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DateJump } from "@/components/date-jump";
import { FoodCollected, SummaryCards, WhoCollected } from "@/components/summary";
import { PageHeader, Segments } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import {
  addDays, addMonths, dayRange, formatDay, formatMonth, isDay, isMonth, lastDayOfMonth, monthRange, thisMonth, today,
} from "@/lib/dates";
import { count, naira } from "@/lib/format";
import { getDays, getNames, getSummary } from "@/lib/queries";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; month?: string }> }) {
  const [profile, params] = await Promise.all([requireProfile(), searchParams]);
  const monthly = params.view === "monthly";
  const day = isDay(params.date) && params.date <= today() ? params.date : today();
  const month = isMonth(params.month) && params.month <= thisMonth() ? params.month : thisMonth();
  const range = monthly ? monthRange(month) : dayRange(day);
  const label = monthly ? formatMonth(month) : formatDay(day);
  const from = monthly ? `${month}-01` : day;
  const to = monthly ? lastDayOfMonth(month) : day;

  const [summary, names, days] = await Promise.all([getSummary(range), getNames(), monthly ? getDays(range) : []]);
  const most = Math.max(1, ...days.map((d) => Number(d.cash_total)));

  return (
    <>
      <PageHeader title="Reports" note={`${label}. ${Object.keys(names).length > 1 || profile.role === "admin" ? "All family records." : "Your own records."}`}>
        <Segments label="Report" items={[
          { href: "/reports", label: "Daily", active: !monthly },
          { href: "/reports?view=monthly", label: "Monthly", active: monthly },
        ]} />
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {monthly
          ? <DateJump kind="month" label="Month" value={month} max={thisMonth()} previous={addMonths(month, -1)} next={month < thisMonth() ? addMonths(month, 1) : null} />
          : <DateJump kind="date" label="Day" value={day} max={today()} previous={addDays(day, -1)} next={day < today() ? addDays(day, 1) : null} />}
        <div className="flex flex-wrap gap-3">
          <Link href={`/transactions?from=${from}&to=${to}`} className="btn btn-quiet">See the records</Link>
          {profile.role === "admin" && (
            <a href={`/api/export?from=${from}&to=${to}`} className="btn btn-primary"><Download className="size-5" aria-hidden /> Export CSV</a>
          )}
        </div>
      </div>

      <SummaryCards s={summary} period={label} />
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <WhoCollected s={summary} names={names} />
        <FoodCollected s={summary} names={names} />
      </div>

      {monthly && days.length > 0 && (
        <section className="card mt-4 overflow-hidden">
          <h2 className="px-5 pb-3 pt-5 text-lg font-bold text-deep">Day by day</h2>
          <table className="w-full border-t border-beige">
            <thead className="text-left text-sm text-muted">
              <tr className="border-b border-beige">
                <th className="px-4 py-3 font-semibold sm:px-5">Day</th>
                <th className="hidden w-2/5 sm:table-cell"><span className="sr-only">Share of the highest day</span></th>
                <th className="px-2 py-3 text-right font-semibold">Cash</th>
                <th className="px-4 py-3 text-right font-semibold sm:px-5">Food records</th>
              </tr>
            </thead>
            <tbody className="num divide-y divide-beige">
              {days.map((d) => (
                <tr key={d.day}>
                  <td className="px-4 py-3 sm:px-5"><Link href={`/reports?date=${d.day}`} className="font-semibold text-forest underline-offset-4 hover:underline">{formatDay(d.day)}</Link></td>
                  <td className="hidden sm:table-cell" aria-hidden>
                    {Number(d.cash_total) > 0 && <div className="h-2 rounded-full bg-forest" style={{ width: `${(Number(d.cash_total) / most) * 100}%` }} />}
                  </td>
                  <td className="px-2 py-3 text-right font-semibold">{naira(d.cash_total)}</td>
                  <td className="px-4 py-3 text-right sm:px-5">{count(d.food_count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
