import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Forgot password" };

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-bold text-deep">Reset your password</h1>
      <p className="mb-7 mt-1 text-muted">We will email you a link. Family members can also ask an administrator to set a new password for them.</p>
      <ForgotForm expired={Boolean(expired)} />
      <p className="mt-5 text-center">
        <Link href="/login" className="inline-block py-2 font-semibold text-forest underline-offset-4 hover:underline">Back to sign in</Link>
      </p>
    </>
  );
}
