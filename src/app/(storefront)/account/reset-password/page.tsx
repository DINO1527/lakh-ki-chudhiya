import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/features/customers/components/auth-shell";
import { AuthForm } from "@/features/customers/components/auth-form";
import { setPasswordFromRecovery } from "@/features/customers/server/auth-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Choose a new password | Lacora",
  robots: { index: false, follow: false },
};

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ResetPasswordPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const error = first(params.error);
  return (
    <AuthShell
      title="Choose a new password."
      description="Give your account a fresh password that only you know."
    >
      {error && (
        <p className="form-message form-message--error" role="alert">
          {error === "rate-limit"
            ? "Too many requests. Wait a minute, then try again."
            : "The reset link may have expired. Request a new one and try again."}
        </p>
      )}
      <AuthForm action={setPasswordFromRecovery} mode="reset" />
      <p className="account-links">
        <Link href="/account/forgot-password">Request a new reset link</Link>
      </p>
    </AuthShell>
  );
}

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}
