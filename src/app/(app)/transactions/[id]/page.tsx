import { ArrowLeft, Banknote, ShoppingBasket } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminActions } from "@/components/admin-transaction";
import { ItemsBought } from "@/components/items-bought";
import { CategoryChip, IconBadge, VoidedChip } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { naira, titleOf, valueOf } from "@/lib/format";
import { getNames, isUuid } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { AuditLog, PurchaseItem, Transaction } from "@/lib/types";

export const metadata: Metadata = { title: "Transaction" };

function changes({ action, previous_data: a, new_data: b }: AuditLog) {
  if (action !== "corrected") return [];
  const list: { label: string; from: string; to: string }[] = [];
  const add = (label: string, from: string, to: string) => { if (from !== to) list.push({ label, from, to }); };
  add("Item", a.item_name ?? "", b.item_name ?? "");
  add(a.transaction_type === "cash" ? "Amount" : "Quantity", valueOf(a), valueOf(b));
  add(a.transaction_type === "cash" ? "Purpose" : "Description", a.description ?? "none", b.description ?? "none");
  if (a.transaction_type === "food") add("Price", a.price ? naira(a.price) : "none", b.price ? naira(b.price) : "none");
  return list;
}
const ACTIONS = { corrected: "Corrected", voided: "Voided", restored: "Restored" };

export default async function TransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const [profile, { id }] = await Promise.all([requireProfile(), params]);
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [{ data: t, error }, names, logs, items] = await Promise.all([
    supabase.from("transactions").select("*").eq("id", id).maybeSingle<Transaction>(),
    getNames(),
    profile.role === "admin"
      ? supabase.from("audit_logs").select("*").eq("transaction_id", id).order("created_at", { ascending: false }).returns<AuditLog[]>()
      : null,
    supabase.from("purchase_items").select("id, item_name, quantity, price, created_at, removed_at")
      .eq("transaction_id", id).order("created_at").returns<PurchaseItem[]>(),
  ]);
  if (items.error) throw new Error(items.error.message);
  if (error) throw new Error(error.message);
  if (logs?.error) throw new Error(logs.error.message);
  if (!t) notFound();

  const cash = t.transaction_type === "cash";
  const details: [string, string][] = [
    ["Collected by", names[t.user_id] ?? "Family member"],
    ["Date and time", formatDateTime(t.created_at)],
    ...(cash ? [] : [
      ["Total price", t.price === null ? "Not entered" : naira(t.price)],
      ["Payment", t.payment_id ? "Paid" : t.status === "voided" ? "Not needed" : "Not paid yet"],
    ] satisfies [string, string][]),
    [cash ? "Purpose" : "Description", t.description || "None given"],
    ["Transaction ID", t.reference],
  ];

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/transactions" className="mb-4 inline-flex min-h-11 items-center gap-2 font-semibold text-forest">
        <ArrowLeft className="size-5" aria-hidden /> Transaction history
      </Link>
      <article className="card p-5 sm:p-7">
        <div className="flex items-start gap-4">
          <IconBadge icon={cash ? Banknote : ShoppingBasket} tone={cash ? "green" : "brown"} />
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold wrap-anywhere">{titleOf(t)}</h1>
            <p className={`num mt-1 text-4xl font-bold tracking-tight wrap-anywhere ${t.status === "voided" ? "text-muted line-through" : cash ? "text-forest" : "text-bark"}`}>{valueOf(t)}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5"><CategoryChip type={t.transaction_type} />{t.status === "voided" && <VoidedChip />}</div>
        </div>
        <dl className="mt-6 divide-y divide-beige border-y border-beige">
          {details.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-6 py-3.5">
              <dt className="shrink-0 text-muted">{label}</dt><dd className="num text-right font-medium wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
        {profile.role === "admin" ? <div className="mt-5"><AdminActions t={t} /></div>
          : <p className="mt-5 text-sm text-muted">Something wrong? Ask an administrator to correct it. Records cannot be deleted.</p>}
      </article>

      {cash && (
        <ItemsBought transactionId={t.id} cash={Number(t.amount)} items={items.data!}
          canEdit={t.status === "active" && (profile.role === "admin" || t.user_id === profile.id)} />
      )}

      {logs && logs.data!.length > 0 && (
        <section className="card mt-4 p-5 sm:p-7">
          <h2 className="text-lg font-bold text-deep">Change history</h2>
          <ol className="mt-4 space-y-5">
            {logs.data!.map((log) => (
              <li key={log.id} className="border-l-2 border-sage pl-4">
                <p className="font-semibold">{ACTIONS[log.action]} by {names[log.admin_id] ?? "an administrator"}</p>
                <p className="text-sm text-muted">{formatDateTime(log.created_at)}</p>
                {changes(log).map((c) => (
                  <p key={c.label} className="mt-1 wrap-anywhere">{c.label}: <s className="text-muted">{c.from}</s> <span aria-hidden>→</span><span className="sr-only">changed to</span> <strong>{c.to}</strong></p>
                ))}
                <p className="mt-1 wrap-anywhere">Reason: {log.reason}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
