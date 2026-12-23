import type { Metadata } from "next";
import { LoginForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-2xl font-bold text-deep">Sign in</h1>
      <p className="mb-7 mt-1 text-muted">Use your own HOMEVAULT login.</p>
      <LoginForm />
    </>
  );
}
