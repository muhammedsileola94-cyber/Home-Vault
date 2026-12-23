import { Download, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HistoryFilters } from "@/components/filters";
import { TransactionList } from "@/components/transaction-list";
import { Empty, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { today } from "@/lib/dates";
import { count } from "@/lib/format";
import { PAGE_SIZE, getItemTotals, getNames, listTransactions, readFilters, type Filters } from "@/lib/queries";

export const metadata: Metadata = { title: "Transaction history" };

function href(base: string, f: Filters, page = 1) {
  const params = new URLSearchParams(Object.entries(f).filter((e): e is [string, string] => Boolean(e[1])));
  if (page > 1) params.set("page", String(page));
  return `${base}${params.size ? `?${params}` : ""}`;
}

export default async function HistoryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [profile, params, names] = await Promise.all([requireProfile(), searchParams, getNames()]);
  const filters = readFilters(params);
  const page = Math.min(100_000, Math.max(1, Math.trunc(Number(params.page)) || 1));
  const { rows, total } = await listTransactions(filters, (page - 1) * PAGE_SIZE, PAGE_SIZE);
  const items = await getItemTotals(rows);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader title="Transaction history" note={`${count(total)} ${total === 1 ? "record" : "records"}`}>
        {profile.role === "admin" && (
          <a href={href("/api/export", filters)} className="btn btn-quiet"><Download className="size-5" aria-hidden /> Export CSV</a>
        )}
      </PageHeader>
      <HistoryFilters filters={filters} names={names} today={today()} />
      <section className="card overflow-hidden" aria-label="Records">
        {rows.length ? <TransactionList rows={rows} names={names} items={items} /> : (
          <Empty icon={SearchX} title="No records found">
            {page > 1 ? <Link href={href("/transactions", filters)} className="font-semibold text-forest underline">Go to the first page</Link>
              : Object.values(filters).some(Boolean) ? "Try a different search, or clear the filters."
              : "Records appear here as soon as cash or food is recorded."}
          </Empty>
        )}
        {rows.length > 0 && pages > 1 && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-beige px-4 py-3">
            {page > 1 ? <Link className="btn btn-quiet" href={href("/transactions", filters, page - 1)}>Newer</Link> : <span className="w-20" />}
            <span className="num text-sm text-muted">Page {page} of {pages}</span>
            {page < pages ? <Link className="btn btn-quiet" href={href("/transactions", filters, page + 1)}>Older</Link> : <span className="w-20" />}
          </nav>
        )}
      </section>
    </>
  );
}
