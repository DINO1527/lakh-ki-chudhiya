import { CommerceToolbar } from "@/components/storefront/commerce-toolbar";
import type { Metadata } from "next";
import { CommerceSteps } from "@/features/cart/components/commerce-steps";
import { CartPageClient } from "@/features/cart/components/cart-page-client";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Your bag | Lacora",
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return (
    <main className="page-shell cart-page" id="main-content">
      <CommerceToolbar title="Your bag" backHref="/shop" backLabel="Back to designs" />
      <p className="eyebrow">Your selections</p>
      <h1 className="page-heading">Your bag.</h1>
      <p className="page-intro">
        Review your selected sizes, current offer and delivery estimate before checkout.
      </p>
      <CommerceSteps current="bag" />
      <CartPageClient />
    </main>
  );
}
