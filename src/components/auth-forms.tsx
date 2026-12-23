"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, resetPassword, signIn } from "@/lib/actions";
import { Field, FormError, PasswordField, SubmitButton } from "./client-ui";

const EmailField = () => (
  <Field label="Email">
    {(id) => (
      <input id={id} name="email" type="email" autoComplete="username" autoCapitalize="none" required className="field" />
    )}
  </Field>
);

export function LoginForm() {
  const [result, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="space-y-5">
      <EmailField />
      <PasswordField label="Password" name="password" autoComplete="current-password" />
      <FormError>{result && !result.ok && result.message}</FormError>
      <SubmitButton pending={pending} busy="Signing in…" className="btn-primary min-h-13 w-full text-lg">Sign in</SubmitButton>
      <p className="text-center">
        <Link href="/forgot-password" className="inline-block py-2 font-semibold text-forest underline-offset-4 hover:underline">Forgot your password?</Link>
      </p>
    </form>
  );
}

export function ForgotForm({ expired }: { expired: boolean }) {
  const [result, action, pending] = useActionState(requestPasswordReset, null);
  if (result?.ok) {
    return (
      <div role="status" className="card p-5">
        <MailCheck className="size-7 text-forest" aria-hidden />
        <p className="mt-3 text-lg font-semibold text-deep">Check your email</p>
        <p className="mt-1 text-muted">{result.message}</p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-5">
      <EmailField />
      <FormError>
        {result ? result.message : expired ? "That link has expired or was opened on another device. Ask for a new one here." : null}
      </FormError>
      <SubmitButton pending={pending} busy="Sending…" className="btn-primary min-h-13 w-full text-lg">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetForm() {
  const [result, action, pending] = useActionState(resetPassword, null);
  return (
    <form action={action} className="space-y-5">
      <PasswordField label="New password" name="password" autoComplete="new-password" hint="At least 8 characters." />
      <PasswordField label="New password again" name="confirm" autoComplete="new-password" />
      <FormError>{result && !result.ok && result.message}</FormError>
      <SubmitButton pending={pending} className="btn-primary min-h-13 w-full text-lg">Save new password</SubmitButton>
    </form>
  );
}
