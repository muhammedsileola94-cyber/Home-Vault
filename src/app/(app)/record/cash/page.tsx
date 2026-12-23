import type { Metadata } from "next";
import { CashForm } from "@/components/record-forms";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Record cash" };

export default async function RecordCashPage() {
  const profile = await requireProfile();
  return (
    <>
      <h1 className="mx-auto mb-4 max-w-lg text-2xl font-bold tracking-tight text-deep">Record cash</h1>
      <CashForm name={profile.full_name} />
    </>
  );
}
