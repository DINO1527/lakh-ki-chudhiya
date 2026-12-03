import type { Metadata } from "next";
import { AuthShell } from "@/features/customers/components/auth-shell";
import { AuthForm } from "@/features/customers/components/auth-form";
import Link from "next/link";
import { signInCustomer } from "@/features/customers/server/auth-actions";
import { safeCustomerReturnPath } from "@/features/customers/domain/auth-navigation";
import { GoogleSignInOption } from "@/features/customers/components/google-sign-in-option";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Customer sign in | Lacora",
  robots: { index: false, follow: false },
};

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CustomerLoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const error = first(params.error);
  const status = first(params.status);
  const next = safeCustomerReturnPath(first(params.next));
  return (
    <AuthShell
      title="Welcome back."
      description="Sign in for your orders, saved details and a bag that follows you."
    >
      {status === "signed-out" && (
        <p className="form-message" role="status">
          You have been signed out.
        </p>
      )}
      {error && (
        <p className="form-message form-message--error" role="alert">
          {loginErrorMessage(error)}
        </p>
      )}
      <AuthForm action={signInCustomer} mode="login" next={next} />
      <GoogleSignInOption next={next} />
      <div className="account-links">
        <Link href="/account/forgot-password">Forgot password?</Link>
        <Link
          href={`/account/register${next === "/account" ? "" : `?next=${encodeURIComponent(next)}`}`}
        >
          Create a customer account
        </Link>
      </div>
    </AuthShell>
  );
}

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function loginErrorMessage(error: string): string {
  switch (error) {
    case "setup":
      return "Customer sign-in or account links are not configured for this site. Please contact the store team.";
    case "rate-limit":
      return "Too many sign-in attempts were made. Wait a little while, then try again.";
    case "provider-unavailable":
      return "Google sign-in is not enabled for this store yet. Use email and password instead.";
    case "oauth":
      return "Google sign-in did not finish. You can try again or use email and password.";
    case "callback":
      return "That sign-in or verification link could not be completed. Request a fresh link and try again.";
    default:
      return "We could not sign you in. Check your email and password, then try again. If email confirmation is pending, use the verification link sent to your inbox.";
  }
}
