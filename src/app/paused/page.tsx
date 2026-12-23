import { Lock } from "lucide-react";
import { signOut } from "@/lib/actions";

export default function PausedPage() {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="card max-w-sm p-7 text-center">
        <Lock className="mx-auto size-8 text-warm" aria-hidden />
        <h1 className="mt-4 text-xl font-bold text-deep">This account is not active</h1>
        <p className="mt-2 text-muted">Ask the HOMEVAULT administrator in your family to switch it on.</p>
        <form action={signOut} className="mt-6"><button className="btn btn-primary w-full">Back to sign in</button></form>
      </div>
    </main>
  );
}
