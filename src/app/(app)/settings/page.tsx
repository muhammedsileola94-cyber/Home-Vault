import type { Metadata } from "next";
import { PasswordForm, SharedVisibility } from "@/components/settings-forms";
import { PageHeader } from "@/components/ui";
import { signOut } from "@/lib/actions";
import { requireProfile } from "@/lib/auth";
import { dayOf, formatDay } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const profile = await requireProfile();
  const isAdmin = profile.role === "admin";
  const supabase = await createClient();
  const { data: settings } = await supabase.from("app_settings").select("shared_visibility").maybeSingle();
  const details = [
    ["Name", profile.full_name], ["Email", profile.email],
    ["Access", isAdmin ? "Administrator" : "Family member"], ["Member since", formatDay(dayOf(profile.created_at))],
  ];
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" />
      <div className="space-y-4">
        <section className="card p-5 sm:p-6">
          <h2 className="text-lg font-bold text-deep">Your account</h2>
          <dl className="mt-3 divide-y divide-beige">
            {details.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-6 py-3"><dt className="text-muted">{label}</dt><dd className="text-right font-medium wrap-anywhere">{value}</dd></div>
            ))}
          </dl>
          {!isAdmin && <p className="mt-2 text-sm text-muted">Ask an administrator if your name needs changing.</p>}
        </section>
        {isAdmin && (
          <section className="card p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-bold text-deep">Family records</h2>
            <SharedVisibility shared={Boolean(settings?.shared_visibility)} />
          </section>
        )}
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-bold text-deep">Change password</h2>
          <PasswordForm />
        </section>
        <form action={signOut}><button className="btn btn-quiet w-full text-danger">Logout</button></form>
      </div>
    </div>
  );
}
