import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ReviewReminders } from "@/features/customers/components/review-reminders";
import { ChevronRight, Package, MapPin, ShieldCheck, UserRound } from "lucide-react";
import { AccountShell } from "@/features/customers/components/account-shell";
import {
  AccountLoadError,
  AccountSignOutButton,
} from "@/features/customers/components/account-feedback";
import { signOutCustomer } from "@/features/customers/server/auth-actions";
import { requireCustomer } from "@/features/customers/server/access";
import { friendlyStatus } from "@/features/customers/domain/account";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your account | Lacora",
  robots: { index: false, follow: false },
};
export default async function AccountPage({
  searchParams,
}: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const { supabase, user } = await requireCustomer();
  const [profileResult, addressResult, ordersResult, params] = await Promise.all([
    supabase
      .from("customer_profiles")
      .select("full_name, phone")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("customer_addresses")
      .select("address, city")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("orders")
      .select("id, reference, status, created_at", { count: "exact" })
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1),
    searchParams,
  ]);
  const profile = profileResult.data;
  const address = addressResult.data;
  const name = profile?.full_name?.trim() || "Your account";
  const firstName = profile?.full_name?.trim().split(/\s+/)[0];
  const order = ordersResult.data?.[0];
  return (
    <AccountShell
      active="overview"
      title={firstName ? "Hello, " + firstName + "." : "Welcome back."}
      description="A little space for your orders, details and peace of mind."
    >
      {params.error === "signout" && (
        <div className="account-notice account-notice--error" role="alert">
          We couldn’t sign you out. Please try again.
        </div>
      )}
      {params.status === "password-updated" && (
        <p className="account-notice account-notice--success" role="status">
          Your password has been updated.
        </p>
      )}
      <section className="account-identity" aria-label="Signed-in account">
        <span className="account-avatar" aria-hidden="true">
          {profile?.full_name?.trim().charAt(0).toUpperCase() || <UserRound size={26} />}
        </span>
        <div>
          <h2>{name}</h2>
          <p>{user.email}</p>
          <span>{user.email_confirmed_at ? "Email verified" : "Email verification pending"}</span>
        </div>
        <Link aria-label="Edit profile" href="/account/profile">
          <ChevronRight aria-hidden="true" />
        </Link>
      </section>
      {(profileResult.error || addressResult.error) && (
        <AccountLoadError message="Some account details are unavailable. We haven’t changed your saved information." />
      )}
      <div className="account-overview-grid">
        <Link className="account-summary-tile" href="/account/orders">
          <Package aria-hidden="true" size={22} />
          <span>Order history</span>
          <strong>
            {ordersResult.error
              ? "View orders"
              : (ordersResult.count ?? 0) +
                ((ordersResult.count ?? 0) === 1 ? " order" : " orders")}
          </strong>
          <ChevronRight aria-hidden="true" size={18} />
        </Link>
        <Link className="account-summary-tile" href="/account/profile">
          <MapPin aria-hidden="true" size={22} />
          <span>Delivery address</span>
          <strong>
            {addressResult.error ? "Check details" : address?.city || "Add an address"}
          </strong>
          <ChevronRight aria-hidden="true" size={18} />
        </Link>
      </div>
      <section className="account-panel">
        <div className="account-section-heading">
          <h2>Latest order</h2>
          <Link href="/account/orders">
            View all <ChevronRight aria-hidden="true" size={14} />
          </Link>
        </div>
        {ordersResult.error ? (
          <AccountLoadError message="Your latest order couldn’t be loaded." />
        ) : order ? (
          <Link
            className="account-latest-order"
            href={"/order/" + order.reference + "?from=account"}
          >
            <span className="account-row-icon">
              <Package aria-hidden="true" />
            </span>
            <div>
              <strong>{order.reference}</strong>
              <span>{friendlyStatus(order.status)}</span>
            </div>
            <ChevronRight aria-hidden="true" size={18} />
          </Link>
        ) : (
          <div className="account-small-empty">
            <Package aria-hidden="true" size={28} />
            <h3>Your story starts here</h3>
            <p>Your orders will appear here after you place one.</p>
            <Link className="account-text-link" href="/shop">
              Find your next favourite
            </Link>
          </div>
        )}
      </section>
      <Suspense
        fallback={
          <p className="order-muted" role="status">
            Checking delivery review reminders…
          </p>
        }
      >
        <ReviewReminders />
      </Suspense>
      <section className="account-panel account-menu" aria-label="Account settings">
        <h2>Account settings</h2>
        <Link href="/account/profile">
          <span className="account-row-icon">
            <UserRound aria-hidden="true" />
          </span>
          <span>
            <strong>Profile & delivery</strong>
            <small>Personal details and your saved address</small>
          </span>
          <ChevronRight aria-hidden="true" size={18} />
        </Link>
        <Link href="/account/security">
          <span className="account-row-icon">
            <ShieldCheck aria-hidden="true" />
          </span>
          <span>
            <strong>Sign-in & security</strong>
            <small>Password and connected sign-in methods</small>
          </span>
          <ChevronRight aria-hidden="true" size={18} />
        </Link>
        <form action={signOutCustomer}>
          <AccountSignOutButton />
        </form>
      </section>
      <p className="account-bottom-note">
        <ShieldCheck aria-hidden="true" size={16} />
        Your account details stay private.
      </p>
    </AccountShell>
  );
}
