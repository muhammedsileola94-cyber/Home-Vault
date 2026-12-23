import type { Transaction } from "@/lib/types";

const whole = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });
const kobo = new Intl.NumberFormat("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const plain = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 3 });

export function naira(value: number | string | null) {
  const n = Number(value ?? 0);
  return `₦${Number.isInteger(n) ? whole.format(n) : kobo.format(n)}`;
}
export const count = (value: number | string | null) => plain.format(Number(value ?? 0));

const PLURALS: Record<string, [string, string]> = {
  pieces: ["piece", "pieces"], bottles: ["bottle", "bottles"], packs: ["pack", "packs"],
  bags: ["bag", "bags"], cartons: ["carton", "cartons"], cups: ["cup", "cups"],
  kilograms: ["kg", "kg"], grams: ["g", "g"], litres: ["L", "L"],
};
export function quantity(value: number | string | null, unit: string | null) {
  const n = Number(value ?? 0);
  const words = PLURALS[(unit ?? "").toLowerCase()];
  return `${count(n)} ${words ? words[n === 1 ? 0 : 1] : (unit ?? "")}`.trim();
}

export const titleOf = (t: Transaction) =>
  t.transaction_type === "food" ? (t.item_name ?? "Food item") : t.description || "Cash collected";
/** "₦2,500, not paid" for a food record, "Not paid" for cash. */
export function priceLine(t: Transaction) {
  if (t.transaction_type === "cash") return t.payment_id ? "Paid" : "Not paid";
  if (t.price == null) return "No price";
  return `${naira(t.price)}, ${t.payment_id ? "paid" : "not paid"}`;
}
export const valueOf = (t: Transaction) =>
  t.transaction_type === "cash" ? naira(t.amount) : quantity(t.quantity, t.unit);
