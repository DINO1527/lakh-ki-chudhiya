"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
export function RefreshPaymentStatus() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      className="text-link"
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
    >
      {pending ? "Checking payment…" : "Refresh payment status"}
    </button>
  );
}
