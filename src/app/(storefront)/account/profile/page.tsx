import type { Metadata } from "next";
import { AccountShell } from "@/features/customers/components/account-shell";
import { AccountProfileForm } from "@/features/customers/components/account-forms";
import { AccountLoadError } from "@/features/customers/components/account-feedback";
import { requireCustomer } from "@/features/customers/server/access";
import { loadAddresses, loadDistricts } from "@/features/delivery/server/data";
import { AddressBook } from "@/features/delivery/components/address-editor";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Profile & delivery | Lacora",
  robots: { index: false, follow: false },
};
export default async function CustomerProfilePage() {
  const { supabase, user } = await requireCustomer("/account/profile");
  const [profile, address] = await Promise.all([
    supabase
      .from("customer_profiles")
      .select("full_name, phone")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("customer_default_addresses")
      .select("address, city, postal_code")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);
  const [addresses, districts] = await Promise.all([
    loadAddresses(supabase, user.id),
    loadDistricts(),
  ]);
  return (
    <AccountShell
      active="profile"
      title="Profile & delivery"
      description="Personal details and saved addresses."
    >
      {profile.error || address.error ? (
        <AccountLoadError message="We couldn’t load your saved details. Try again before editing so your existing information stays safe." />
      ) : (
        <AccountProfileForm
          email={user.email ?? ""}
          initial={{
            full_name: profile.data?.full_name ?? "",
            phone: profile.data?.phone ?? "",
            delivery_address: address.data?.address ?? "",
            delivery_city: address.data?.city ?? "",
            delivery_postal_code: address.data?.postal_code ?? "",
          }}
        />
      )}
      <AddressBook addresses={addresses} districts={districts} />
    </AccountShell>
  );
}
