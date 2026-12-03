"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CircleAlert, RefreshCw, ChevronRight, LoaderCircle, LogOut } from "lucide-react";
import { useFormStatus } from "react-dom";

export function AccountSignOutButton() {
  const { pending } = useFormStatus();
  return (
    <button className="account-signout-button" disabled={pending} type="submit">
      <span className="account-row-icon">
        {pending ? <LoaderCircle aria-hidden="true" /> : <LogOut aria-hidden="true" />}
      </span>
      <span>
        <strong>{pending ? "Signing out…" : "Sign out"}</strong>
        <small>End your session on this device</small>
      </span>
      <ChevronRight aria-hidden="true" size={18} />
    </button>
  );
}

export function AccountLoadError({
  message = "Your details could not be loaded. Please try again.",
}: Readonly<{ message?: string }>) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className="account-notice account-notice--error" role="alert">
      <CircleAlert aria-hidden="true" size={20} />
      <div>
        <strong>Let’s try that again</strong>
        <p>{message}</p>
        <button
          className="account-inline-button"
          disabled={pending}
          onClick={() => startTransition(() => router.refresh())}
          type="button"
        >
          <RefreshCw aria-hidden="true" size={15} />
          {pending ? "Retrying…" : "Try again"}
        </button>
      </div>
    </div>
  );
}
