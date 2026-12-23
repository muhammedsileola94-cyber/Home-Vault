import type { Metadata } from "next";
import { FoodForm } from "@/components/record-forms";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Record food item" };

export default async function RecordFoodPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  // Suggestions only help typing; the form works without them.
  const { data } = await supabase.rpc("food_suggestions");
  return (
    <>
      <h1 className="mx-auto mb-4 max-w-lg text-2xl font-bold tracking-tight text-deep">Record food item</h1>
      <FoodForm name={profile.full_name} suggestions={((data ?? []) as { item_name: string }[]).map((d) => d.item_name)} />
    </>
  );
}
