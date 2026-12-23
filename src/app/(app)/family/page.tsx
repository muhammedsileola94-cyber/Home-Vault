import type { Metadata } from "next";
import { AddMemberButton, MemberActions } from "@/components/family";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { count, naira } from "@/lib/format";
import { getSummary } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Family members" };

export default async function FamilyPage() {
  const me = await requireAdmin();
  const supabase = await createClient();
  const [{ data, error }, summary] = await Promise.all([
    supabase.from("profiles").select("*").order("is_active", { ascending: false }).order("full_name").returns<Profile[]>(),
    getSummary({ p_from: null, p_to: null }),
  ]);
  if (error) throw new Error(error.message);

  return (
    <>
      <PageHeader title="Family members" note="Each person signs in with their own login."><AddMemberButton /></PageHeader>
      <ul className="grid gap-4 md:grid-cols-2">
        {data.map((m) => {
          const totals = summary.members.find((t) => t.user_id === m.id);
          return (
            <li key={m.id} className="card flex flex-col gap-4 p-5">
              <div className="flex items-center gap-3.5">
                <span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-full text-lg font-bold ${m.is_active ? "bg-mist text-forest" : "bg-beige text-muted"}`}>
                  {m.full_name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-semibold">{m.full_name}{m.id === me.id && <span className="font-normal text-muted"> (you)</span>}</p>
                  <p className="truncate text-sm text-muted">{m.email}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  !m.is_active ? "bg-[#f8e6e1] text-danger" : m.role === "admin" ? "bg-deep text-white" : "bg-mist text-forest"
                }`}>{!m.is_active ? "Not active" : m.role === "admin" ? "Administrator" : "Member"}</span>
              </div>
              <p className="num mt-auto text-muted">
                {totals ? <><strong className="text-ink">{naira(totals.cash_total)}</strong> in cash and {count(totals.food_count)} food {Number(totals.food_count) === 1 ? "record" : "records"}, all time</> : "No records yet"}
              </p>
              <MemberActions m={m} self={m.id === me.id} />
            </li>
          );
        })}
      </ul>
    </>
  );
}
