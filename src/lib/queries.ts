import "server-only";
import { createClient } from "@/lib/supabase/server";
import { addDays, isDay, startOfDay, type Range } from "@/lib/dates";
import type { DayTotal, FoodTotal, ItemTotals, MemberTotal, Names, Outstanding, Payment, Transaction } from "@/lib/types";

export const PAGE_SIZE = 25;

export type Filters = {
  type?: "cash" | "food";
  member?: string;
  from?: string;
  to?: string;
  q?: string;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

type Params = Record<string, string | string[] | undefined>;

/** Reads filters from the page address, ignoring anything invalid. */
export function readFilters(params: Params): Filters {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  let from = isDay(params.from) ? params.from : undefined;
  let to = isDay(params.to) ? params.to : undefined;
  if (from && to && from > to) [from, to] = [to, from];
  return {
    type: params.type === "cash" || params.type === "food" ? params.type : undefined,
    member: isUuid(params.member) ? params.member : undefined,
    from, to,
    q: q || undefined,
  };
}

export async function getNames(): Promise<Names> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("member_directory");
  if (error) throw new Error(error.message);
  return Object.fromEntries((data as { id: string; full_name: string }[]).map((m) => [m.id, m.full_name]));
}

export async function listTransactions(f: Filters, offset: number, limit: number) {
  const supabase = await createClient();
  const { data, error, count } = await supabase
    .rpc("search_transactions", {
      p_type: f.type ?? null,
      p_member: f.member ?? null,
      p_from: f.from ? startOfDay(f.from) : null,
      p_to: f.to ? startOfDay(addDays(f.to, 1)) : null,
      p_search: f.q ?? null,
    }, { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id")
    .range(offset, offset + limit - 1);
  // PGRST103: the page asked for is past the end of the list.
  if (error && error.code !== "PGRST103") throw new Error(error.message);
  return { rows: (data ?? []) as Transaction[], total: count ?? 0 };
}

export async function getItemTotals(rows: Transaction[]): Promise<ItemTotals> {
  const p_ids = rows.filter((t) => t.transaction_type === "cash").map((t) => t.id);
  if (!p_ids.length) return {};
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("item_totals", { p_ids });
  if (error) throw new Error(error.message);
  return Object.fromEntries(
    (data as { transaction_id: string; total: number; items: string }[])
      .map((d) => [d.transaction_id, { total: Number(d.total), items: d.items }]),
  );
}

async function rpc<T>(name: string, args?: Range): Promise<T[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

export async function getSummary(range: Range) {
  const [members, food] = await Promise.all([
    rpc<MemberTotal>("totals_by_member", range),
    rpc<FoodTotal>("food_totals", range),
  ]);
  const sum = (key: "cash_total" | "cash_count" | "food_count") =>
    members.reduce((total, m) => total + Number(m[key]), 0);
  const cashCount = sum("cash_count");
  const foodCount = sum("food_count");
  return {
    members, food,
    cashTotal: Math.round(sum("cash_total") * 100) / 100,
    cashCount, foodCount, total: cashCount + foodCount,
  };
}
export type Summary = Awaited<ReturnType<typeof getSummary>>;

export async function getOutstanding() {
  const members = await rpc<Outstanding>("outstanding_by_member");
  const sum = (key: "items" | "unpriced") => members.reduce((n, m) => n + Number(m[key]), 0);
  // Work in kobo so decimals add up exactly.
  const money = (key: "total" | "cash_total" | "food_total") =>
    members.reduce((n, m) => n + Math.round(Number(m[key]) * 100), 0) / 100;
  return { members, total: money("total"), cash: money("cash_total"), food: money("food_total"), items: sum("items"), unpriced: sum("unpriced") };
}

export async function getUnpaid(limit = 200): Promise<Transaction[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions").select("*")
    .eq("status", "active").is("payment_id", null)
    .order("created_at", { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return data as Transaction[];
}

/** The latest payments with the records each one covered. */
export async function getPayments(limit = 20): Promise<(Payment & { rows: Transaction[] })[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .select("id, amount, item_count, note, paid_by, created_at, undone_at, undone_by, undone_reason")
    .order("created_at", { ascending: false }).limit(limit).returns<Payment[]>();
  if (error) throw new Error(error.message);
  return Promise.all(data.map(async (p) => {
    if (p.undone_at) return { ...p, rows: [] };
    const covered = await supabase.from("transactions").select("*").eq("payment_id", p.id).order("created_at");
    if (covered.error) throw new Error(covered.error.message);
    return { ...p, rows: covered.data as Transaction[] };
  }));
}

export const getDays = (range: Range) => rpc<DayTotal>("totals_by_day", range);
