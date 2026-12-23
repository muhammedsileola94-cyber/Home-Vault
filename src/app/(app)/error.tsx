"use client";

import { CloudOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { Empty } from "@/components/ui";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <div className="card">
      <Empty icon={CloudOff} title="This page could not load">
        <p>Your records are safe. Check your connection and try again.</p>
        <button className="btn btn-primary mt-5" onClick={() => startTransition(() => { router.refresh(); reset(); })}>Try again</button>
      </Empty>
    </div>
  );
}
