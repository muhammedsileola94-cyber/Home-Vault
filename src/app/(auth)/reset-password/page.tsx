import type { Metadata } from "next";
import { ResetForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "New password" };

export default function ResetPage() {
  return (
    <>
      <h1 className="mb-7 text-2xl font-bold text-deep">Choose a new password</h1>
      <ResetForm />
    </>
  );
}
