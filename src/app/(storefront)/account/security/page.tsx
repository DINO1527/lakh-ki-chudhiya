import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import { AccountShell } from "@/features/customers/components/account-shell";
import { AccountPasswordForm } from "@/features/customers/components/account-forms";
import { GoogleMark } from "@/features/customers/components/google-mark";
import { requireCustomer } from "@/features/customers/server/access";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Sign-in & security | Lacora",
  robots: { index: false, follow: false },
};
export default async function CustomerSecurityPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const { user } = await requireCustomer("/account/security");
  const params = await searchParams;
  const providers = Array.isArray(user.app_metadata.providers) ? user.app_metadata.providers : [];
  const email = providers.includes("email");
  const google = providers.includes("google");
  return (
    <AccountShell
      active="security"
      title="Sign-in & security"
      description="Know how you sign in. Keep your account in your hands."
    >
      {params.error && (
        <p className="account-notice account-notice--error" role="alert">
          {params.error === "rate-limit"
            ? "Too many attempts. Wait a minute, then try again."
            : params.error === "setup"
              ? "This security service is unavailable. Please try again later."
              : "Your request couldn’t be completed. Please try again."}
        </p>
      )}
      <section className="account-panel">
        <h2>Sign-in methods</h2>
        <p className="account-panel-intro">Connected to {user.email}.</p>
        <div className="account-provider-list">
          {email && (
            <div>
              <Mail aria-hidden="true" size={22} />
              <span>
                <strong>Email & password</strong>
                <small>{user.email_confirmed_at ? "Email verified" : "Verification pending"}</small>
              </span>
              <span className="account-tag">Connected</span>
            </div>
          )}
          {google && (
            <div>
              <GoogleMark />
              <span>
                <strong>Google</strong>
                <small>Use your Google account to sign in</small>
              </span>
              <span className="account-tag">Connected</span>
            </div>
          )}
          {!email && !google && (
            <div>
              <KeyRound aria-hidden="true" size={22} />
              <span>
                <strong>External sign-in</strong>
                <small>Your account is managed by your sign-in provider.</small>
              </span>
            </div>
          )}
        </div>
      </section>
      {email ? (
        <AccountPasswordForm />
      ) : (
        <section className="account-panel">
          <h2>Add an email password</h2>
          <p className="account-panel-intro">
            You can keep using Google. To add a password for the same account, request a reset link
            at your verified sign-in email. Never share that link.
          </p>
          <Link className="account-secondary-action" href="/account/forgot-password">
            <Mail aria-hidden="true" size={18} />
            Send me to password recovery
          </Link>
        </section>
      )}
      <p className="account-bottom-note">
        <ShieldCheck aria-hidden="true" size={16} />
        We’ll never ask for your password in a message.
      </p>
    </AccountShell>
  );
}
