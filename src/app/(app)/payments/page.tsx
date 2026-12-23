import { CircleCheck, HandCoins } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/client-ui";
import { PayButton, UndoButton } from "@/components/payments";
import { TransactionList } from "@/components/transaction-list";
import { Empty, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { count, naira, quantity, titleOf } from "@/lib/format";
import { getNames, getOutstanding, getPayments, getUnpaid } from "@/lib/queries";

export const metadata: Metadata = { title: "Payments" };

export default async function PaymentsPage() {
  const [profile, names, owed, unpaid, history] = await Promise.all([
    requireProfile(), getNames(), getOutstanding(), getUnpaid(), getPayments(),
  ]);
  const isAdmin = profile.role === "admin";
  const seesFamily = isAdmin || Object.keys(names).length > 1;

  return (
    <>
      <AutoRefresh />
      <PageHeader title="Payments" note={seesFamily ? "Cash and food items the family has taken from the shop." : "Cash and food items you have taken from the shop."} />

      <section className="rounded-[1.25rem] bg-forest p-5 text-white shadow-(--shadow-card) sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <h2 className="font-medium text-white/90">Outstanding balance</h2>
            <p className="num mt-2 text-4xl font-bold tracking-tight wrap-anywhere sm:text-5xl">
              <span className="double-rule inline-block leading-tight">{naira(owed.total)}</span>
            </p>
            <p className="mt-2 text-[#c9d6bf]">{owed.items === 0 ? "Everything is paid." : `${count(owed.items)} ${owed.items === 1 ? "record" : "records"} to pay for`}</p>
            {owed.total > 0 && (
              <dl className="num mt-4 grid w-fit grid-cols-[auto_auto] gap-x-8 gap-y-1.5 border-t border-white/20 pt-4">
                <dt className="text-white/90">Cash collected</dt><dd className="text-right font-semibold">{naira(owed.cash)}</dd>
                <dt className="text-white/90">Food items</dt><dd className="text-right font-semibold">{naira(owed.food)}</dd>
              </dl>
            )}
          </div>
          {isAdmin && owed.items > 0 && <PayButton total={owed.total} items={owed.items} />}
        </div>
      </section>

      {owed.unpriced > 0 && (
        <p className="mt-4 rounded-2xl bg-sand px-4 py-3.5 text-bark">
          <strong>{count(owed.unpriced)} food {owed.unpriced === 1 ? "item has" : "items have"} no price</strong> and {owed.unpriced === 1 ? "is" : "are"} not in this balance.{" "}
          {isAdmin ? "Open it in the list and press Correct to add the price." : "An administrator can add the price."}
        </p>
      )}

      {seesFamily && owed.members.some((m) => Number(m.items) > 0) && (
        <section className="card mt-4 overflow-hidden">
          <h2 className="px-5 pb-3 pt-5 text-lg font-bold text-deep">Who owes what</h2>
          <ul className="divide-y divide-beige border-t border-beige">
            {owed.members.filter((m) => Number(m.items) > 0).map((m) => (
              <li key={m.user_id} className="flex items-baseline justify-between gap-3 px-5 py-3.5">
                <span className="min-w-0"><span className="block truncate font-semibold">{names[m.user_id] ?? "Family member"}</span>
                  <span className="num text-sm text-muted">{naira(m.cash_total)} cash + {naira(m.food_total)} food items</span></span>
                <span className="num font-bold text-bark">{naira(m.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card mt-4 overflow-hidden">
        <h2 className="px-5 py-4 text-lg font-bold text-deep">Not paid yet</h2>
        {unpaid.length ? <TransactionList rows={unpaid} names={names} items={{}} /> : (
          <Empty icon={CircleCheck} title="Nothing to pay">New records appear here until they are paid for.</Empty>
        )}
        {unpaid.length < owed.items + owed.unpriced && (
          <p className="border-t border-beige px-5 py-3.5 text-sm text-muted">Showing the newest {unpaid.length}. The balance includes all of them.</p>
        )}
      </section>

      {(isAdmin || history.length > 0) && (
        <section className="card mt-4 overflow-hidden">
          <h2 className="px-5 py-4 text-lg font-bold text-deep">Payment history</h2>
          {history.length === 0 ? <Empty icon={HandCoins} title="Nothing cleared yet" /> : (
            <ul className="divide-y divide-beige border-t border-beige">
              {history.map((p) => (
                <li key={p.id} className="px-5 py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className={`num text-xl font-bold ${p.undone_at ? "text-muted line-through" : "text-forest"}`}>{naira(p.amount)}</p>
                      <p className="text-sm text-muted">Cleared by {names[p.paid_by] ?? "an administrator"}, {formatDateTime(p.created_at)}</p>
                      {p.note && <p className="mt-1 wrap-anywhere">{p.note}</p>}
                      {p.undone_at && (
                        <p className="mt-1 text-sm text-danger wrap-anywhere">
                          Undone by {names[p.undone_by!] ?? "an administrator"}, {formatDateTime(p.undone_at)}. Reason: {p.undone_reason}
                        </p>
                      )}
                    </div>
                    {isAdmin && !p.undone_at && <UndoButton id={p.id} amount={Number(p.amount)} />}
                  </div>
                  {!p.undone_at && (
                    <details className="mt-2">
                      <summary className="inline-flex min-h-10 cursor-pointer items-center font-semibold text-forest">
                        See {p.item_count === 1 ? "the record" : `the ${count(p.item_count)} records`}
                      </summary>
                      <ul className="divide-y divide-beige rounded-2xl bg-cream px-4">
                        {p.rows.map((t) => (
                          <li key={t.id}>
                            <Link href={`/transactions/${t.id}`} className="flex justify-between gap-4 py-2.5 hover:underline">
                              <span className="min-w-0 wrap-anywhere">{titleOf(t)}{t.transaction_type === "food" && `, ${quantity(t.quantity, t.unit)}`}
                                <span className="block text-sm text-muted">{names[t.user_id] ?? "Family member"}</span></span>
                              <span className="num font-semibold">{naira(t.amount ?? t.price)}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  );
}
