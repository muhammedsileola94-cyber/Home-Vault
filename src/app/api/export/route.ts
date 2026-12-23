import type { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { dayOf, formatTime, today } from "@/lib/dates";
import { getItemTotals, getNames, listTransactions, readFilters } from "@/lib/queries";
import type { ItemTotals, Transaction } from "@/lib/types";

// Quotes every cell, and stops spreadsheets running a typed "=..." as a formula.
function cell(value: string | number | null) {
  let v = value === null ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return `"${v.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  await requireAdmin();
  const filters = readFilters(Object.fromEntries(request.nextUrl.searchParams));
  const names = await getNames();

  const rows: Transaction[] = [];
  const items: ItemTotals = {};
  for (;;) {
    const page = await listTransactions(filters, rows.length, 1000);
    rows.push(...page.rows);
    // In small groups, to keep each request short.
    for (let i = 0; i < page.rows.length; i += 200) Object.assign(items, await getItemTotals(page.rows.slice(i, i + 200)));
    if (!page.rows.length || rows.length >= page.total) break;
  }

  const lines = [
    ["Reference", "Date", "Time", "Family member", "Category", "Item", "Quantity", "Unit", "Price (NGN)", "Payment",
      "Amount (NGN)", "Items bought total (NGN)", "Items bought", "Description", "Status", "Transaction ID"],
    ...rows.map((t) => [
      t.reference, dayOf(t.created_at), formatTime(t.created_at), names[t.user_id] ?? "",
      t.transaction_type === "cash" ? "Cash" : "Food item", t.item_name,
      t.quantity === null ? null : Number(t.quantity), t.unit,
      t.price === null ? null : Number(t.price),
      t.transaction_type === "cash" || t.status === "voided" ? null : t.payment_id ? "Paid" : "Not paid",
      t.amount === null ? null : Number(t.amount),
      items[t.id]?.total ?? null, items[t.id]?.items ?? null, t.description,
      t.status === "voided" ? "Voided" : "Active", t.id,
    ]),
  ].map((line) => line.map(cell).join(","));

  const period = filters.from || filters.to ? `${filters.from ?? "start"}-to-${filters.to ?? today()}` : today();
  return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="homevault-${period}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
