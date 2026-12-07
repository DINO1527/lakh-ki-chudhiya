import { CommerceToolbar } from "@/components/storefront/commerce-toolbar";
import type { Metadata } from "next";
import { CommerceSteps } from "@/features/cart/components/commerce-steps";
import { CheckoutForm, type CheckoutPrefill } from "@/features/orders/components/checkout-form";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";

import { preferredAddress } from "@/features/delivery/domain/address-selection";
import type { SavedAddress, District } from "@/features/delivery/domain/types";
import { loadAddresses, loadDistricts } from "@/features/delivery/server/data";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Checkout | Lacora",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  let savedAddresses: SavedAddress[] = [];
  let districts: District[] = [];
  let isSignedIn = false;
  let initialValues: CheckoutPrefill | undefined;
  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    isSignedIn = Boolean(user);
    [savedAddresses, districts] = await Promise.all([
      user ? loadAddresses(supabase, user.id) : Promise.resolve([]),
      loadDistricts(),
    ]);
    if (user) {
      const { data: profile } = await supabase
        .from("customer_profiles")
        .select("full_name, phone")
        .eq("user_id", user.id)
        .maybeSingle();
      const preferred = preferredAddress(savedAddresses);
      initialValues = {
        deliveryDistrict: preferred?.district_code ?? "",
        customerName: preferred?.recipient_name ?? profile?.full_name ?? "",
        customerEmail: user.email ?? "",
        customerPhone: preferred?.phone ?? profile?.phone ?? "",
        deliveryAddress: preferred?.address ?? "",
        deliveryCity: preferred?.city ?? "",
        deliveryPostalCode: preferred?.postal_code ?? "",
      };
    }
  }

  return (
    <main className="page-shell checkout-page" id="main-content">
      <CommerceToolbar title="Checkout" backHref="/cart" backLabel="Back to bag" />
      <p className="eyebrow">Secure checkout</p>
      <h1 className="page-heading">Checkout</h1>
      <CommerceSteps current="delivery" />
      <CheckoutForm
        savedAddresses={savedAddresses}
        districts={districts}
        initialValues={initialValues}
        isSignedIn={isSignedIn}
      />
    </main>
  );
}
