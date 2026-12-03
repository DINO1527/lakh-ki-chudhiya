import type { Metadata } from "next";
import Link from "next/link";
import { signOutCustomer } from "@/features/customers/server/auth-actions";
import { requireCustomer } from "@/features/customers/server/access";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your account | Lacora",
  robots: { index: false },
};

export default async function AccountPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const { supabase, user } = await requireCustomer();
  const [{ data: profile }, { data: address }, params] = await Promise.all([
    supabase
      .from("customer_profiles")
      .select("full_name, phone")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("customer_default_addresses").select("city").eq("user_id", user.id).maybeSingle(),
    searchParams,
  ]);

  return (
    <main className="page-shell account-page" id="main-content">
      <p className="eyebrow">Welcome back</p>
      <h1 className="page-heading">Your account</h1>
      <p className="page-intro">Signed in as {user.email ?? "customer"}.</p>
      {first(params.status) === "password-updated" && (
        <p className="form-message" role="status">
          Your password was updated.
        </p>
      )}
      {first(params.error) === "signout" && (
        <p className="form-message form-message--error" role="alert">
          Sign-out could not be completed. Please try again.
        </p>
      )}
      {profile?.full_name && <p>{profile.full_name}</p>}
      <div className="account-card-grid">
        <Link className="account-card" href="/account/orders">
          <strong>Order history</strong>
          <span>View order status and saved order details.</span>
        </Link>
        <Link className="account-card" href="/account/profile">
          <strong>Profile</strong>
          <span>
            {address?.city
              ? "Delivery address saved for " + address.city
              : profile?.phone || "Add contact and delivery details for checkout."}
          </span>
        </Link>
        <Link className="account-card" href="/account/security">
          <strong>Account security</strong>
          <span>Change your password after signing in.</span>
        </Link>
      </div>
      <form action={signOutCustomer} className="account-signout">
        <button className="button button--secondary" type="submit">
          Sign out
        </button>
      </form>
    </main>
  );
}

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}
