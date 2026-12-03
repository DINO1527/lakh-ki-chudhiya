import type { Metadata } from "next";
import Link from "next/link";
import { signInAdmin } from "@/features/admin/server/auth-actions";
import { AuthShell } from "@/features/customers/components/auth-shell";
import { AuthForm } from "@/features/customers/components/auth-form";
import { GoogleSignInOption } from "@/features/customers/components/google-sign-in-option";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Staff sign in | Lacora",
  robots: { index: false, follow: false },
};
const messages: Record<string, string> = {
  credentials:
    "We could not sign you in to the store desk. Check your details and access with the owner.",
  unauthorized:
    "We could not sign you in to the store desk. Check your details and access with the owner.",
  setup: "Staff sign-in is unavailable. Contact the store owner.",
  "rate-limit": "Too many attempts. Wait a minute before trying again.",
  oauth: "Google sign-in could not be completed. Try again or sign in with email.",
  "provider-unavailable": "Google sign-in is not available yet.",
};
export default async function AdminLoginPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  return (
    <AuthShell
      admin
      title="Welcome to the desk."
      description="Sign in with your authorised staff account to take care of your store."
    >
      {error && (
        <p className="form-message form-message--error" role="alert">
          {messages[error] ?? messages.credentials}
        </p>
      )}
      <AuthForm action={signInAdmin} mode="login" />
      <GoogleSignInOption next="/admin" admin />
      <div className="account-links">
        <Link href="/account/forgot-password">Forgot password?</Link>
      </div>
      <p className="auth-hint">
        Need staff access? Ask the store owner. Creating a customer account does not grant staff
        permissions.
      </p>
    </AuthShell>
  );
}
