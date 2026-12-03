import type { Metadata } from "next";
import { AuthShell } from "@/features/customers/components/auth-shell";
import { AuthForm } from "@/features/customers/components/auth-form";
import Link from "next/link";
import {
  registerCustomer,
  resendCustomerConfirmation,
} from "@/features/customers/server/auth-actions";
import { safeCustomerReturnPath } from "@/features/customers/domain/auth-navigation";
import { GoogleSignInOption } from "@/features/customers/components/google-sign-in-option";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Create an account | Lacora",
  robots: { index: false, follow: false },
};

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CustomerRegisterPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const error = first(params.error);
  const status = first(params.status);
  const next = safeCustomerReturnPath(first(params.next));
  const resent = first(params.resent) === "1";
  return (
    <AuthShell
      title="Make it yours."
      description="Create your account and keep your favourite finds close."
    >
      {status === "check-email" && (
        <p className="form-message" role="status">
          {resent
            ? "If that address is waiting for confirmation, a new verification link has been requested."
            : "If that address can be registered, a verification link will be sent when email delivery is configured."}
        </p>
      )}
      {error && (
        <p className="form-message form-message--error" role="alert">
          {registrationErrorMessage(error)}
        </p>
      )}
      {status === "check-email" && (
        <AuthForm action={resendCustomerConfirmation} mode="resend" next={next} />
      )}
      {status !== "check-email" && (
        <AuthForm action={registerCustomer} mode="register" next={next} />
      )}
      <GoogleSignInOption next={next} />
      <p className="auth-hint">
        Already use Google with this email? Continue with Google. To add a password, use the
        password reset link for the same email.
      </p>
      <p className="account-links">
        Already registered?{" "}
        <Link
          href={`/account/login${next === "/account" ? "" : `?next=${encodeURIComponent(next)}`}`}
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function registrationErrorMessage(error: string): string {
  switch (error) {
    case "setup":
      return "Registration links are not configured for this site. Please contact the store team.";
    case "invalid":
      return "Check your name, email and password. The password fields must match and contain at least 12 characters.";
    case "password":
      return "Choose a stronger password with at least 12 characters.";
    case "rate-limit":
      return "Too many account requests were made. Wait a little while, then try again.";
    case "email-unavailable":
      return "Email registration is currently unavailable. Please contact the store team.";
    default:
      return "We could not create the account. Check the details or try signing in. If this continues, the store team should check email and redirect settings in Supabase Auth.";
  }
}
