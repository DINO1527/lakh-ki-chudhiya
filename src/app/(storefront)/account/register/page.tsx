import type { Metadata } from "next";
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
    <main className="page-shell account-page" id="main-content">
      <p className="eyebrow">Customer account</p>
      <h1 className="page-heading">Create an account</h1>
      <p className="page-intro">Use an email address you can access to receive account messages.</p>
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
        <form action={resendCustomerConfirmation} className="account-form">
          <input name="next" type="hidden" value={next} />
          <label>
            Email for verification
            <input autoComplete="email" maxLength={254} name="email" required type="email" />
          </label>
          <button className="button button--secondary" type="submit">
            Resend verification email
          </button>
        </form>
      )}
      <form action={registerCustomer} className="account-form">
        <input name="next" type="hidden" value={next} />
        <label>
          Name
          <input autoComplete="name" maxLength={120} name="full_name" required />
        </label>
        <label>
          Email
          <input autoComplete="email" maxLength={254} name="email" required type="email" />
        </label>
        <label>
          Password
          <input
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            name="password"
            required
            type="password"
          />
          <span className="field-hint">Use at least 12 characters.</span>
        </label>
        <label>
          Confirm password
          <input
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            name="confirm_password"
            required
            type="password"
          />
        </label>
        <button className="button button--primary" type="submit">
          Create account
        </button>
      </form>
      <GoogleSignInOption next={next} />
      <p className="account-links">
        Already registered?{" "}
        <Link
          href={`/account/login${next === "/account" ? "" : `?next=${encodeURIComponent(next)}`}`}
        >
          Sign in
        </Link>
      </p>
    </main>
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
