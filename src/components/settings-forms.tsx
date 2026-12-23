"use client";

import { useActionState, useOptimistic, useTransition } from "react";
import { changePassword, setSharedVisibility } from "@/lib/actions";
import { FormError, PasswordField, SubmitButton, useResult, useToast } from "./client-ui";

export function PasswordForm() {
  const [result, action, pending] = useActionState(changePassword, null);
  useResult(result);
  return (
    <form action={action} className="space-y-4">
      <PasswordField label="Current password" name="current" autoComplete="current-password" />
      <PasswordField label="New password" name="password" autoComplete="new-password" hint="At least 8 characters." />
      <PasswordField label="New password again" name="confirm" autoComplete="new-password" />
      <FormError>{result && !result.ok && result.message}</FormError>
      <SubmitButton pending={pending}>Change password</SubmitButton>
    </form>
  );
}

export function SharedVisibility({ shared }: { shared: boolean }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [on, setOn] = useOptimistic(shared);
  return (
    <label className="flex items-center gap-4">
      <span className="flex-1">
        <strong className="block">Let family members see everyone&apos;s records</strong>
        <span className="text-muted">When this is off, each person sees only their own. Administrators always see everything.</span>
      </span>
      <input type="checkbox" role="switch" checked={on} disabled={pending}
        onChange={(e) => { const next = e.target.checked; start(async () => { setOn(next); toast(await setSharedVisibility(next)); }); }}
        className="relative h-8 w-14 shrink-0 cursor-pointer appearance-none rounded-full bg-[#b9ab98] transition-colors before:absolute before:left-1 before:top-1 before:size-6 before:rounded-full before:bg-white before:transition-transform checked:bg-forest checked:before:translate-x-6" />
    </label>
  );
}
