"use client";
import Link from "next/link";
import { CircleAlert, RefreshCw } from "lucide-react";
export default function AccountError({ reset }: Readonly<{ reset: () => void }>) {
  return (
    <main className="customer-account account-failure" id="main-content">
      <CircleAlert aria-hidden="true" size={36} />
      <h1>We couldn’t open this page</h1>
      <p>Please try again, or return to your account to check the latest saved details.</p>
      <button className="auth-submit" onClick={reset} type="button">
        <RefreshCw aria-hidden="true" size={18} />
        Try again
      </button>
      <Link className="account-cancel" href="/account">
        Back to account
      </Link>
      <Link className="account-text-link" href="/shop">
        Continue shopping
      </Link>
    </main>
  );
}
