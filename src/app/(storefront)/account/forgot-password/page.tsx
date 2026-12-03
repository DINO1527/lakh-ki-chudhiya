import type { Metadata } from "next";
import { AuthShell } from "@/features/customers/components/auth-shell";
import { AuthForm } from "@/features/customers/components/auth-form";
import Link from "next/link";
import { requestCustomerPasswordReset } from "@/features/customers/server/auth-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Reset password | Lacora",
  robots: { index: false, follow: false },
};

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ForgotPasswordPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const sent = first(params.status) === "sent";
  const error = first(params.error);
  return (
    <AuthShell
      title="A fresh start."
      description="Enter your email and we’ll help you get back to your account."
    >
      {error && (
        <p className="form-message form-message--error" role="alert">
          {error === "rate-limit"
            ? "Too many requests. Wait a minute, then try again."
            : error === "setup"
              ? "Password recovery links are not configured for this site. Please contact the store team."
              : "The request could not be completed. Please try again."}
        </p>
      )}
      {sent ? (
        <p className="form-message" role="status">
          If that address has an account, a reset link will be sent when email delivery is
          configured.
        </p>
      ) : (
        <AuthForm action={requestCustomerPasswordReset} mode="forgot" />
      )}
      <Link className="text-link" href="/account/login">
        Return to sign in
      </Link>
    </AuthShell>
  );
}

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}
