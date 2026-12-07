import { CommerceToolbar } from "@/components/storefront/commerce-toolbar";
import type { Metadata } from "next";
import { CommerceSteps } from "@/features/cart/components/commerce-steps";
import { CheckoutForm, type CheckoutPrefill } from "@/features/orders/components/checkout-form";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";

import { loadAddresses, loadDistricts } from "@/features/delivery/server/data";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Checkout | Lacora",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const [savedAddresses, districts] = await Promise.all([loadAddresses(), loadDistricts()]);
  let isSignedIn = false;
  let initialValues: CheckoutPrefill | undefined;
  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    isSignedIn = Boolean(user);
    if (user) {
      const [{ data: profile }, { data: address }] = await Promise.all([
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
      const preferred = savedAddresses.find((a) => a.is_default) ?? savedAddresses[0];
      initialValues = {
        deliveryDistrict: preferred?.district_code ?? "",
        customerName: preferred?.recipient_name ?? profile?.full_name ?? "",
        customerEmail: user.email ?? "",
        customerPhone: preferred?.phone ?? profile?.phone ?? "",
        deliveryAddress: preferred?.address ?? address?.address ?? "",
        deliveryCity: preferred?.city ?? address?.city ?? "",
        deliveryPostalCode: preferred?.postal_code ?? address?.postal_code ?? "",
      };
    }
  }

  return (
    <main className="page-shell checkout-page" id="main-content">
      <CommerceToolbar title="Checkout" backHref="/cart" backLabel="Back to bag" />
      <p className="eyebrow">Secure checkout</p>
      <h1 className="page-heading">Checkout</h1>
      <p className="page-intro">
        Review the current offer, delivery fee and payment choices. Stock is reserved only when
        staff confirm your order.
      </p>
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
